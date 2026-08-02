export interface CurrentWeather {
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  rainProbability?: number;
}

export interface DailyWeather {
  date: string;
  weatherCode: number;
  temperatureMin: number;
  temperatureMax: number;
  humidity: number;
  windSpeed: number;
  rainProbability?: number;
}

export interface WeatherForecast {
  current: CurrentWeather;
  daily: DailyWeather[];
  requestedDays: number;
}
