package deye

import (
	"math"
	"testing"
	"time"
)

func TestSunPosition(t *testing.T) {
	const lat, lon = 48.14, 11.58
	at := func(month time.Month, day, hour, min int) time.Time {
		return time.Date(2026, month, day, hour, min, 0, 0, time.UTC)
	}
	for _, c := range []struct {
		name   string
		at     time.Time
		az, el float64
	}{
		// At solar noon the elevation is 90 - latitude + declination.
		{"summer solstice, solar noon", at(time.June, 21, 11, 16), 180, 65.3},
		{"winter solstice, solar noon", at(time.December, 21, 11, 12), 180, 18.4},
		// At the equinox the sun rises due east and sets due west.
		{"equinox, sunrise", at(time.March, 20, 5, 21), 90, 0},
		{"equinox, sunset", at(time.March, 20, 17, 21), 270, 0},
	} {
		az, el := SunPosition(lat, lon, c.at)
		if math.Abs(az-c.az) > 1.5 || math.Abs(el-c.el) > 1 {
			t.Errorf("%s: azimuth %.1f, elevation %.1f, want about %.0f and %.1f", c.name, az, el, c.az, c.el)
		}
	}
}

// The position must agree with the sunrise and sunset shown on the page.
func TestSunPositionMatchesSunTimes(t *testing.T) {
	const lat, lon = 48.14, 11.58
	rise, set := SunTimes(lat, lon)
	now := time.Now()
	_, offset := now.Zone()
	u := now.UTC()
	midnight := time.Date(u.Year(), u.Month(), u.Day(), 0, 0, 0, 0, time.UTC)
	for _, h := range []float64{rise, set} {
		at := midnight.Add(time.Duration((h - float64(offset)/3600) * float64(time.Hour)))
		if _, el := SunPosition(lat, lon, at); math.Abs(el+0.833) > 0.1 {
			t.Errorf("at %.2f h the sun stands at %.2f degrees, want the horizon", h, el)
		}
	}
}
