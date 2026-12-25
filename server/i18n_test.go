package main

import (
	"encoding/json"
	"html"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
)

func readWeb(t *testing.T, name string) string {
	t.Helper()
	b, err := os.ReadFile(filepath.Join("web", name))
	if err != nil {
		t.Fatal(err)
	}
	return strings.ReplaceAll(string(b), "\r\n", "\n")
}

// romanian reads one of the tables in i18n.js; they are written as plain JSON.
func romanian(t *testing.T, name string) map[string]string {
	t.Helper()
	js := readWeb(t, "i18n.js")
	_, rest, ok := strings.Cut(js, "const "+name+" = ")
	table, _, ok2 := strings.Cut(rest, "\n};")
	if !ok || !ok2 {
		t.Fatalf("no table %s in i18n.js", name)
	}
	m := map[string]string{}
	if err := json.Unmarshal([]byte(table+"\n}"), &m); err != nil {
		t.Fatalf("table %s: %v", name, err)
	}
	return m
}

var (
	placeholder = regexp.MustCompile(`\{\d\}|[#*]`)
	hasLetters  = regexp.MustCompile(`[A-Za-z]{2}`)
	// Values before the first reading, such as "-- kWh", and the product's name.
	notWords = regexp.MustCompile(`^(--.*|Tesla Charge Control|\{\{.*\}\})$`)
)

// A new text must come with its Romanian, or half a page stays in English.
func TestEveryTextHasARomanianTranslation(t *testing.T) {
	ro := romanian(t, "RO")
	need := func(where, text, ctx string) {
		if ro[text] == "" && ro[ctx+":"+text] == "" {
			t.Errorf("%s: no Romanian for %q", where, text)
		}
	}

	call := regexp.MustCompile(`\b(?:tr\(|setTr\(\w+, |trIn\('(\w+)', )(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")`)
	calls := 0
	for _, name := range []string{"app.js", "debug.js", "debug.html", "log.html"} {
		for _, m := range call.FindAllStringSubmatch(readWeb(t, name), -1) {
			calls++
			need(name, m[2]+m[3], m[1])
		}
	}
	if calls < 100 {
		t.Errorf("found only %d translated texts in the scripts; has the way they are written changed?", calls)
	}

	drop := regexp.MustCompile(`(?s)<script.*?</script>|<style.*?</style>|<!--.*?-->|<svg.*?</svg>`)
	whole := regexp.MustCompile(`(?s)<(?:p|li)[^>]* data-i18n>(.*?)</(?:p|li)>`)
	attr := regexp.MustCompile(` (?:title|aria-label)="([^"]*)"`)
	text := regexp.MustCompile(`>([^<>]+)<`)
	for _, name := range []string{"index.html", "log.html", "debug.html"} {
		page := drop.ReplaceAllString(readWeb(t, name), "")
		for _, m := range whole.FindAllStringSubmatch(page, -1) {
			need(name, html.UnescapeString(m[1]), "")
		}
		page = whole.ReplaceAllString(page, "")
		for _, re := range []*regexp.Regexp{attr, text} {
			for _, m := range re.FindAllStringSubmatch(page, -1) {
				if s := strings.TrimSpace(html.UnescapeString(m[1])); hasLetters.MatchString(s) && !notWords.MatchString(s) {
					need(name, s, "")
				}
			}
		}
	}
}

// The reasons the controller gives are sentences built from pieces and numbers.
// Each must match a pattern in i18n.js, with "#" where a number goes.
func TestEveryReasonHasARomanianTranslation(t *testing.T) {
	ro := romanian(t, "RO_SERVER")
	known := func(text string) bool {
		for en := range ro {
			if strings.Contains(en, text) {
				return true
			}
		}
		return false
	}
	// c.reason = "..." + itoa(x) + "...", also over several lines.
	stmt := regexp.MustCompile(`(?:reason[:=]? *=? +|return |onProgress\()("(?:[^"\\]|\\.)*"(?:\s*\+\s*(?:"(?:[^"\\]|\\.)*"|[\w.]+\([^"\n]*?\)(?:\+1\))?))*)`)
	comment := regexp.MustCompile(`(?m)^\s*//.*$`)
	literal := regexp.MustCompile(`"((?:[^"\\]|\\.)*)"`)
	found := 0
	for _, name := range []string{"charger.go", "guard.go", "outage.go", "ble.go"} {
		src, err := os.ReadFile(filepath.Join("..", "tesla", name))
		if err != nil {
			t.Fatal(err)
		}
		for _, m := range stmt.FindAllStringSubmatch(comment.ReplaceAllString(string(src), ""), -1) {
			var parts []string
			for _, l := range literal.FindAllStringSubmatch(m[1], -1) {
				parts = append(parts, l[1])
			}
			reason := strings.Join(parts, "#")
			if !strings.Contains(reason, " ") && !strings.HasSuffix(reason, "...") {
				continue // a name or an empty string, not a sentence
			}
			found++
			if !known(reason) {
				t.Errorf("%s: no Romanian for the reason %q", name, reason)
			}
		}
	}
	if found < 45 {
		t.Errorf("found only %d reasons; has the way they are written changed?", found)
	}
}

// A translation that loses a number would hide it from the reader.
func TestTranslationsKeepTheirNumbers(t *testing.T) {
	for _, table := range []string{"RO", "RO_SERVER"} {
		for en, ro := range romanian(t, table) {
			a, b := placeholder.FindAllString(en, -1), placeholder.FindAllString(ro, -1)
			if strings.Join(a, "") != strings.Join(b, "") {
				t.Errorf("%q has %v, its Romanian %q has %v", en, a, ro, b)
			}
			if strings.ContainsAny(ro, "şţŞŢ") {
				t.Errorf("%q uses a cedilla where Romanian has a comma below", ro)
			}
		}
	}
}

// Every page offers the switch and loads the translations, by version.
func TestEveryPageHasTheLanguageSwitch(t *testing.T) {
	s := newIndexServer(t)
	for _, path := range []string{"/", "/log", "/debug"} {
		body := lanGet(s.routes(), path).Body.String()
		for _, want := range []string{`<fieldset class="lang">`, `src="/web/i18n.js?v=` + s.assetVer + `"`, `href="/web/lang.css?v=` + s.assetVer + `"`} {
			if !strings.Contains(body, want) {
				t.Errorf("GET %s: missing %s", path, want)
			}
		}
	}
}
