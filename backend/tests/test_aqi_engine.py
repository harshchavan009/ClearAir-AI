from app.services.aqi_engine import compute_cpcb_aqi, compute_us_epa_aqi, evaluate_who_exceedances


def test_cpcb_worked_example_moderate_and_severe():
    # Worked example 1: PM2.5 = 75 ug/m3 -> midpoint of [60, 90] -> AQI [101, 200] => ~150-151
    res = compute_cpcb_aqi({"pm25": 75.0, "pm10": 150.0, "no2": 60.0}, averaging_eligible=True)
    assert res["eligible"] is True
    assert res["dominant_pollutant"] == "pm25"
    assert res["category"] == "Moderately Polluted"
    assert 149 <= res["aqi"] <= 152

    # Worked example 2: Severe winter smog fixture
    severe = compute_cpcb_aqi(
        {"pm25": 280.0, "pm10": 420.0, "no2": 85.0, "co": 2.4, "o3": 40.0},
        averaging_eligible=True,
    )
    assert severe["eligible"] is True
    assert severe["category"] == "Severe"
    assert severe["aqi"] >= 401
    assert severe["dominant_pollutant"] == "pm25"


def test_cpcb_refuses_incomplete_data():
    # Fewer than 3 pollutants
    too_few = compute_cpcb_aqi({"pm25": 110.0, "no2": 45.0}, averaging_eligible=True)
    assert too_few["eligible"] is False
    assert too_few["aqi"] is None
    assert "at least 3 pollutants" in too_few["reason"]

    # 3 gaseous pollutants but NO PM2.5 or PM10
    no_pm = compute_cpcb_aqi({"no2": 50.0, "so2": 30.0, "o3": 60.0}, averaging_eligible=True)
    assert no_pm["eligible"] is False
    assert no_pm["aqi"] is None
    assert "PM2.5 or PM10" in no_pm["reason"]

    # Averaging period ineligible (hourly snapshot only)
    not_24h = compute_cpcb_aqi({"pm25": 95.0, "pm10": 160.0, "no2": 50.0}, averaging_eligible=False)
    assert not_24h["eligible"] is False
    assert not_24h["aqi"] is None


def test_us_epa_2024_pm25_breakpoints_and_truncation():
    # May 2024 EPA revision: 9.0 ug/m3 is upper boundary of Good (AQI 50)
    good_edge = compute_us_epa_aqi({"pm25": 9.09})  # truncated to 9.0
    assert good_edge["eligible"] is True
    assert good_edge["aqi"] == 50
    assert good_edge["category"] == "Good"

    # 35.4 ug/m3 is upper boundary of Moderate (AQI 100)
    mod_edge = compute_us_epa_aqi({"pm25": 35.4})
    assert mod_edge["aqi"] == 100
    assert mod_edge["category"] == "Moderate"

    # 55.5 ug/m3 enters Unhealthy (151-200)
    unhealthy = compute_us_epa_aqi({"pm25": 55.5})
    assert unhealthy["aqi"] == 151
    assert unhealthy["category"] == "Unhealthy"


def test_who_2021_exceedances():
    ex = evaluate_who_exceedances({"pm25": 45.0, "pm10": 45.0, "no2": 50.0})
    by_pol = {item["pollutant"]: item for item in ex}
    assert by_pol["pm25"]["exceeds"] is True
    assert by_pol["pm25"]["multiple_of_guideline"] == 3.0
    assert by_pol["pm10"]["exceeds"] is False
    assert by_pol["no2"]["exceeds"] is True


def test_cpcb_349_worked_example_and_averaging_window():
    # Worked verification: trailing 24-hour mean PM2.5 = 183.271 ug/m3 even when 1h snapshot is 197.4 ug/m3
    # CPCB PM2.5 [120, 250] -> [301, 400]: 301 + ((400 - 301)/(250 - 120)) * (183.271 - 120) = 349.18 -> 349
    res_24h = compute_cpcb_aqi(
        {"pm25": 183.271, "pm10": 185.029, "no2": 67.9, "so2": 65.087, "o3": 28.375, "co": 4.649},
        averaging_eligible=True,
    )
    assert res_24h["eligible"] is True
    assert res_24h["dominant_pollutant"] == "pm25"
    assert res_24h["aqi"] == 349
    assert res_24h["category"] == "Very Poor"
    assert res_24h["sub_indices"]["pm25"]["averaging_period"] == "24-hour"
    assert res_24h["sub_indices"]["pm25"]["concentration"] == 183.271

    # Compare against instant 197.4 ug/m3: 301 + (99/130) * (197.4 - 120) = 360 ("Very Poor")
    res_1h = compute_cpcb_aqi({"pm25": 197.4, "pm10": 198.4, "no2": 71.0}, averaging_eligible=True)
    assert res_1h["aqi"] == 360


def test_us_epa_nowcast_pm25_and_basis_label():
    from app.services.aqi_engine import compute_us_epa_nowcast_pm25

    # Steady 12-hour series at 30.0 ug/m3 => w* = 1.0 => NowCast == 30.0 ug/m3
    steady = [30.0] * 12
    assert compute_us_epa_nowcast_pm25(steady) == 30.0

    # Spike in recent hours downweights older clean hours via w* clamped >= 0.5
    spike_series = [20.0, 20.0, 20.0, 20.0, 20.0, 20.0, 20.0, 20.0, 40.0, 60.0, 80.0, 100.0]
    nowcast_val = compute_us_epa_nowcast_pm25(spike_series)
    assert nowcast_val is not None and 70.0 < nowcast_val <= 100.0

    res_nc = compute_us_epa_aqi({"pm25": 100.0}, nowcast_pm25=nowcast_val)
    assert res_nc["pm25_averaging_basis"] == "12h NowCast"
    assert res_nc["sub_indices"]["pm25"]["averaging_basis"] == "12h NowCast"

    # Insufficient trailing hours refuses NowCast and labels 1h instantaneous explicitly
    assert compute_us_epa_nowcast_pm25([None, None, 25.0]) is None
    res_inst = compute_us_epa_aqi({"pm25": 100.0}, nowcast_pm25=None)
    assert res_inst["pm25_averaging_basis"] == "1h instantaneous"
