export type Coordinates = { latitude: number; longitude: number };

export function isValidCoordinate(coord: unknown): coord is Coordinates {
  return (
    coord != null &&
    typeof coord === 'object' &&
    typeof (coord as Coordinates).latitude === 'number' &&
    typeof (coord as Coordinates).longitude === 'number' &&
    Number.isFinite((coord as Coordinates).latitude) &&
    Number.isFinite((coord as Coordinates).longitude) &&
    Math.abs((coord as Coordinates).latitude) <= 90 &&
    Math.abs((coord as Coordinates).longitude) <= 180
  );
}

export function regionFromCoordinate(
  coord: Coordinates | null | undefined,
  delta = { latitudeDelta: 0.01, longitudeDelta: 0.01 }
) {
  if (!isValidCoordinate(coord)) return null;
  return {
    latitude: coord.latitude,
    longitude: coord.longitude,
    latitudeDelta: delta.latitudeDelta,
    longitudeDelta: delta.longitudeDelta,
  };
}
