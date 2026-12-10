// Portrait screens pull the camera in; planeSize's cover-fit then crops to the centre (portrait + sun).
export function frameFor(aspect) {
  if (aspect >= 1) return { cameraZ: 10, offsetX: 0, offsetY: 0 };
  return { cameraZ: 10 - (1 - aspect) * 2, offsetX: 0, offsetY: 0 };
}
