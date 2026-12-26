package main

import (
	"html/template"
	"math"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"
	"time"
)

func newIndexServer(t *testing.T) *server {
	t.Helper()
	tmpl, err := template.New("index").Parse(indexHTML)
	if err != nil {
		t.Fatal(err)
	}
	return &server{tmpl: tmpl, assetVer: assetVersion()}
}

func lanGet(h http.Handler, path string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	r := httptest.NewRequest("GET", path, nil)
	r.RemoteAddr = "192.168.1.20:5555"
	h.ServeHTTP(w, r)
	return w
}

func TestAssetVersionIsShortHexAndStable(t *testing.T) {
	v := assetVersion()
	if !regexp.MustCompile(`^[0-9a-f]{12}$`).MatchString(v) {
		t.Errorf("assetVersion = %q, want 12 hex digits", v)
	}
	if again := assetVersion(); again != v {
		t.Errorf("assetVersion changed between calls: %q then %q", v, again)
	}
}

// A cache that keeps the old script or stylesheet next to a new page leaves
// the dashboard half updated (it happened behind Cloudflare), so the page
// must name the assets by version.
func TestDashboardNamesItsAssetsByVersion(t *testing.T) {
	s := newIndexServer(t)
	w := lanGet(s.routes(), "/")
	if w.Code != http.StatusOK {
		t.Fatalf("GET /: status %d", w.Code)
	}
	body := w.Body.String()
	for _, ref := range []string{`href="/web/style.css?v=` + s.assetVer + `"`, `src="/web/app.js?v=` + s.assetVer + `"`, `src="/web/scene.js?v=` + s.assetVer + `"`} {
		if !strings.Contains(body, ref) {
			t.Errorf("dashboard does not contain %s", ref)
		}
	}
	if cc := w.Header().Get("Cache-Control"); cc != "no-cache" {
		t.Errorf("dashboard Cache-Control = %q, want no-cache", cc)
	}
}

func TestStaticAssetsAreServedWithQueryAndMustRevalidate(t *testing.T) {
	s := newIndexServer(t)
	h := s.routes()
	for path, want := range map[string]string{
		"/web/style.css?v=abc": "text/css",
		"/web/app.js?v=abc":    "javascript",
		"/web/app.js":          "javascript",
		"/web/i18n.js":         "javascript",
		"/web/lang.css":        "text/css",
		"/web/scene.js?v=abc":  "javascript",
		"/web/car.js?v=abc":    "javascript",
	} {
		w := lanGet(h, path)
		if w.Code != http.StatusOK {
			t.Errorf("GET %s: status %d", path, w.Code)
			continue
		}
		if !strings.Contains(w.Header().Get("Content-Type"), want) {
			t.Errorf("GET %s: content type %q, want %q", path, w.Header().Get("Content-Type"), want)
		}
		if cc := w.Header().Get("Cache-Control"); cc != "no-cache" {
			t.Errorf("GET %s: Cache-Control = %q, want no-cache", path, cc)
		}
	}
}

// The 3D library is most of the page's weight and its path carries its version,
// so browsers may keep it. A wrong path must not be remembered.
func TestVendoredFilesAreCachedForGood(t *testing.T) {
	js, err := staticFS.ReadFile("web/scene.js")
	if err != nil {
		t.Fatal(err)
	}
	m := regexp.MustCompile(`from '\./(vendor/three-[0-9.]+/)three\.module\.min\.js'`).FindStringSubmatch(string(js))
	if m == nil {
		t.Fatal("scene.js does not import the vendored three.js by version")
	}
	h := newIndexServer(t).routes()
	// The module pulls in the core file next to it.
	for _, name := range []string{"three.module.min.js", "three.core.min.js"} {
		w := lanGet(h, "/web/"+m[1]+name)
		if w.Code != http.StatusOK || !strings.Contains(w.Header().Get("Content-Type"), "javascript") {
			t.Errorf("GET %s: status %d, type %q", name, w.Code, w.Header().Get("Content-Type"))
		}
		if cc := w.Header().Get("Cache-Control"); !strings.Contains(cc, "immutable") {
			t.Errorf("GET %s: Cache-Control = %q, want immutable", name, cc)
		}
	}
	w := lanGet(h, "/web/vendor/three-0/missing.js")
	if w.Code != http.StatusNotFound || strings.Contains(w.Header().Get("Cache-Control"), "immutable") {
		t.Errorf("missing vendor file: status %d, Cache-Control %q", w.Code, w.Header().Get("Cache-Control"))
	}
}

// The demo keeps its own time of day, so its sunny afternoon is drawn as one
// whenever it is started.
func TestDemoReportsItsOwnClock(t *testing.T) {
	var inv inverterSource = &demoSim{started: time.Now()}
	c, ok := inv.(sunClock)
	if !ok {
		t.Fatal("the demo house does not implement sunClock")
	}
	now, sunrise, sunset := c.SunClock()
	if now < sunrise || now > sunset || now < demoStartHour || now > demoStartHour+0.1 {
		t.Errorf("SunClock = %.2f (sun %.2f-%.2f), want the demo's start, %.2f", now, sunrise, sunset, demoStartHour)
	}
}

// The demo's sun must stand on the horizon at the demo's own sunrise and sunset,
// or the shadows would disagree with the sky.
func TestDemoSunMatchesItsDay(t *testing.T) {
	for _, h := range []float64{demoSunrise, demoSunset} {
		if _, el := demoSunAt(h); math.Abs(el+0.833) > 0.3 {
			t.Errorf("at %.1f h the sun stands at %.2f degrees, want the horizon", h, el)
		}
	}
}

// With the grid down nothing may cross the meter, and what the house and the
// battery receive must still equal what the sun and the battery give.
func TestDemoOutageCutsTheGrid(t *testing.T) {
	for _, c := range []struct{ pv, batt, grid float64 }{
		{7000, -2000, -4500}, // surplus was being exported
		{0, 0, 900},          // the grid was carrying the house
		{3000, 500, 0},
	} {
		pv, batt, grid := islanded(c.pv, c.batt, c.grid)
		if grid != 0 {
			t.Errorf("%+v: %.0f W still crosses the meter", c, grid)
		}
		if got, want := pv+batt, c.pv+c.batt+c.grid; got != want {
			t.Errorf("%+v: supply %.0f W, want %.0f W", c, got, want)
		}
	}
}

// The east roof carries the morning and the west roof the evening.
func TestDemoSunMovesFromEastToWest(t *testing.T) {
	if e := eastShare(0.1); e < 0.8 {
		t.Errorf("just after sunrise the east roof makes %.0f%%, want most of it", e*100)
	}
	if e := eastShare(0.5); math.Abs(e-0.5) > 0.01 {
		t.Errorf("at noon the east roof makes %.0f%%, want half", e*100)
	}
	if e := eastShare(0.9); e > 0.2 {
		t.Errorf("just before sunset the east roof makes %.0f%%, want little", e*100)
	}
}

// The page must learn which inverter input faces east, or it would show the
// morning sun on the wrong side of the roof.
func TestPageKnowsTheEastString(t *testing.T) {
	for east, want := range map[int]string{0: "pvEastString: 1", 1: "pvEastString: 1", 2: "pvEastString: 2"} {
		s := newIndexServer(t)
		s.cfg.Solar.EastString = east
		w := httptest.NewRecorder()
		s.handleIndex(w, httptest.NewRequest("GET", "/", nil))
		if !strings.Contains(strings.Join(strings.Fields(w.Body.String()), " "), want) {
			t.Errorf("east_string %d: the page does not say %q", east, want)
		}
	}
}

// When the wall connector shows a car that the Bluetooth link cannot read, the
// card says why that is likely: the car is asleep, or out of range.
func TestVehicleCardSaysTheCarMayBeAsleep(t *testing.T) {
	js, err := staticFS.ReadFile("web/app.js")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(js), "Car may be asleep or out of Bluetooth range") {
		t.Error("the vehicle card does not say the car may be asleep or out of Bluetooth range")
	}
	if strings.Contains(string(js), "Car not reachable over Bluetooth") {
		t.Error("the old wording is still in app.js")
	}
}

// When the car turns the Pi away because its Bluetooth connections are taken
// (tesla.VehicleStatus.BLESlotsFull), the card says so instead of guessing.
func TestVehicleCardSaysTheCarsSlotsAreFull(t *testing.T) {
	js, err := staticFS.ReadFile("web/app.js")
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"ble_slots_full", "Bluetooth connections are all taken"} {
		if !strings.Contains(string(js), want) {
			t.Errorf("app.js does not contain %q", want)
		}
	}
}

// The wall connector box shows the lifetime total the server sends (tesla.TWCStatus).
func TestWallConnectorBoxShowsTheLifetimeTotal(t *testing.T) {
	js, err := staticFS.ReadFile("web/app.js")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(js), "lifetime_wh") || !strings.Contains(indexHTML, `id="twcLifetimeWh"`) {
		t.Error("the dashboard does not show the wall connector's lifetime total")
	}
	if strings.Contains(indexHTML, "carEnergyCard") || strings.Contains(string(js), "updateEnergy") {
		t.Error("the removed Car Energy card is still there")
	}
}

// The pause banner is for a connected car only; with none, the vehicle card says so.
func TestPauseBannerNeedsAConnectedCar(t *testing.T) {
	js, err := staticFS.ReadFile("web/app.js")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(js), "t.paused && carConnected") {
		t.Error("the pause banner is not limited to a connected car")
	}
}

// The link-health page lives off the dashboard template, but a CDN that keeps
// an old debug.js next to it leaves the page empty, so it is versioned too.
func TestDebugPageVersionsItsAssets(t *testing.T) {
	s := newIndexServer(t)
	body := lanGet(s.routes(), "/debug").Body.String()
	for _, ref := range []string{`href="/web/debug.css?v=` + s.assetVer + `"`, `src="/web/debug.js?v=` + s.assetVer + `"`} {
		if !strings.Contains(body, ref) {
			t.Errorf("/debug does not reference %s", ref)
		}
	}
}
