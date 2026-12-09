// weather system for tinyworld
// adds some atmosphere to the game

export type WeatherType = 'clear' | 'rain' | 'snow' | 'fog';

export interface WeatherState {
  type: WeatherType;
  intensity: number;  // 0 to 1
  windSpeed: number;  // meters per second
  windDirection: number;  // radians
}

export function createWeather(type: WeatherType): WeatherState {
  return {
    type,
    intensity: 0.5 + Math.random() * 0.5,
    windSpeed: Math.random() * 5,
    windDirection: Math.random() * Math.PI * 2,
  };
}

/**
 * Apply weather effects to player movement.
 * Rain slows you down, snow slows you more, fog reduces visibility.
 */
export function applyWeatherEffects(
  baseSpeed: number,
  weather: WeatherState
): { speed: number; visibility: number } {
  let speedMultiplier = 1.0;
  let visibility = 1.0;

  switch (weather.type) {
    case 'rain':
      speedMultiplier = 1 - (weather.intensity * 0.2);  // up to 20% slower
      visibility = 1 - (weather.intensity * 0.3);
      break;
    case 'snow':
      speedMultiplier = 1 - (weather.intensity * 0.4);  // up to 40% slower
      visibility = 1 - (weather.intensity * 0.5);
      break;
    case 'fog':
      speedMultiplier = 1 - (weather.intensity * 0.1);
      visibility = 1 - (weather.intensity * 0.7);  // big visibility hit
      break;
    case 'clear':
    default:
      // no effects
      break;
  }

  // wind can push you around a bit
  const windEffect = weather.windSpeed * 0.01;
  speedMultiplier += Math.cos(weather.windDirection) * windEffect;

  return {
    speed: baseSpeed * Math.max(0.3, speedMultiplier),  // min 30% speed
    visibility: Math.max(0.2, visibility),  // min 20% visibility
  };
}

/**
 * Randomly change weather over time.
 * Call this every few minutes in the game loop.
 */
export function updateWeather(current: WeatherState): WeatherState {
  // 10% chance to change weather type
  if (Math.random() < 0.1) {
    const types: WeatherType[] = ['clear', 'rain', 'snow', 'fog'];
    const newType = types[Math.floor(Math.random() * types.length)];
    return createWeather(newType);
  }

  // otherwise just vary intensity a bit
  return {
    ...current,
    intensity: Math.max(0.1, Math.min(1.0, current.intensity + (Math.random() - 0.5) * 0.2)),
    windSpeed: Math.max(0, current.windSpeed + (Math.random() - 0.5) * 2),
    windDirection: current.windDirection + (Math.random() - 0.5) * 0.5,
  };
}
