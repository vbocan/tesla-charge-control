package deye

import (
	"fmt"
	"math"
	"time"
)

// SunTimes returns (sunrise, sunset) as fractional hours in local time for today.
// Uses the NOAA simplified solar position algorithm.
func SunTimes(lat, lon float64) (float64, float64) {
	now := time.Now()
	_, offset := now.Zone()
	utcOffset := float64(offset) / 3600.0
	eqtime, decl := solarTerms(now)

	// Hour angle
	latRad := lat * math.Pi / 180
	cosHA := math.Cos(90.833*math.Pi/180)/(math.Cos(latRad)*math.Cos(decl)) -
		math.Tan(latRad)*math.Tan(decl)
	cosHA = math.Max(-1.0, math.Min(1.0, cosHA))
	ha := math.Acos(cosHA) * 180 / math.Pi

	sunriseUTC := 720 - 4*(lon+ha) - eqtime
	sunsetUTC := 720 - 4*(lon-ha) - eqtime

	return sunriseUTC/60 + utcOffset, sunsetUTC/60 + utcOffset
}

// SunPosition returns where the sun stands at the given place and moment: its
// azimuth (degrees clockwise from north) and elevation above the horizon (degrees).
func SunPosition(lat, lon float64, at time.Time) (azimuth, elevation float64) {
	at = at.UTC()
	eqtime, decl := solarTerms(at)
	minutes := float64(at.Hour()*60+at.Minute()) + float64(at.Second())/60
	// The sun moves 15 degrees an hour and stands due south (0) at solar noon.
	hourAngle := (minutes+eqtime+4*lon)/4 - 180
	return SunDirection(lat, decl*180/math.Pi, hourAngle)
}

// SunDirection is SunPosition for a known declination and hour angle (degrees,
// negative before solar noon).
func SunDirection(lat, decl, hourAngle float64) (azimuth, elevation float64) {
	const rad = math.Pi / 180
	sinLat, cosLat := math.Sincos(lat * rad)
	sinDecl, cosDecl := math.Sincos(decl * rad)
	sinHA, cosHA := math.Sincos(hourAngle * rad)
	east := -cosDecl * sinHA
	north := cosLat*sinDecl - sinLat*cosDecl*cosHA
	up := sinLat*sinDecl + cosLat*cosDecl*cosHA
	azimuth = math.Mod(math.Atan2(east, north)/rad+360, 360)
	return azimuth, math.Asin(math.Max(-1, math.Min(1, up))) / rad
}

// solarTerms returns the equation of time (minutes) and the sun's declination
// (radians) on the given day.
func solarTerms(at time.Time) (eqtime, decl float64) {
	yday := at.UTC().YearDay()
	gamma := 2 * math.Pi / 365 * float64(yday-1)

	// Equation of time (minutes)
	eqtime = 229.18 * (0.000075 +
		0.001868*math.Cos(gamma) -
		0.032077*math.Sin(gamma) -
		0.014615*math.Cos(2*gamma) -
		0.040849*math.Sin(2*gamma))

	// Solar declination (radians)
	decl = 0.006918 -
		0.399912*math.Cos(gamma) +
		0.070257*math.Sin(gamma) -
		0.006758*math.Cos(2*gamma) +
		0.000907*math.Sin(2*gamma) -
		0.002697*math.Cos(3*gamma) +
		0.00148*math.Sin(3*gamma)
	return eqtime, decl
}

// FmtHM formats fractional hours as "Xh YYm".
func FmtHM(hours float64) string {
	h := int(hours)
	m := int(math.Mod(hours, 1) * 60)
	return fmt.Sprintf("%dh %02dm", h, m)
}
