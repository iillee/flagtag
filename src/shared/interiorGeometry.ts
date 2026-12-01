export interface InteriorPoint { x: number; y: number; z: number }

export const INTERIOR_CENTER: Readonly<InteriorPoint> = { x: 378, y: 0, z: 422 }
export const INTERIOR_ROTATION_DEG = 20

/** Wooden entry door. Players teleport between this spot and the room at y=0. */
export const DUNGEON_DOOR_POS: Readonly<InteriorPoint> = { x: 352.56, y: 50.26, z: 353.49 }

/**
 * Walkable room is a 10m square plus a 2m vestibule (~8m from center).
 * 12m leaves slack for a jump without reaching the outdoor door (~70m away).
 */
const DUNGEON_ROOM_RADIUS = 12
const DUNGEON_ROOM_MIN_Y = -2
const DUNGEON_ROOM_MAX_Y = 10

/** Pointer interact is 6m; the exit step adds 1m. 12m covers report lag. */
const DUNGEON_DOOR_RADIUS = 12
const DUNGEON_DOOR_Y_SLACK = 8

const rotationRad = (INTERIOR_ROTATION_DEG * Math.PI) / 180
const cosRotation = Math.cos(-rotationRad)
const sinRotation = Math.sin(-rotationRad)

function xzDistance(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx
  const dz = az - bz
  return Math.sqrt(dx * dx + dz * dz)
}

/** Feet position inside the dungeon room, including the vestibule. */
export function isInsideDungeon(x: number, y: number, z: number): boolean {
  if (y < DUNGEON_ROOM_MIN_Y || y > DUNGEON_ROOM_MAX_Y) return false
  return xzDistance(x, z, INTERIOR_CENTER.x, INTERIOR_CENTER.z) <= DUNGEON_ROOM_RADIUS
}

/** Standing at the wooden door, where dungeon entry and exit teleports begin and end. */
export function isNearDungeonDoor(x: number, y: number, z: number): boolean {
  if (Math.abs(y - DUNGEON_DOOR_POS.y) > DUNGEON_DOOR_Y_SLACK) return false
  return xzDistance(x, z, DUNGEON_DOOR_POS.x, DUNGEON_DOOR_POS.z) <= DUNGEON_DOOR_RADIUS
}

/**
 * The fade teleport between the door and the room. Only that pair is exempt
 * from the position speed cap — a report still cannot jump from the room to
 * an arbitrary outdoor point, or from the door to the rest of the map.
 */
export function isDungeonDoorTeleport(
  prevX: number, prevY: number, prevZ: number,
  x: number, y: number, z: number
): boolean {
  const prevInside = isInsideDungeon(prevX, prevY, prevZ)
  const nextInside = isInsideDungeon(x, y, z)
  const prevAtDoor = isNearDungeonDoor(prevX, prevY, prevZ)
  const nextAtDoor = isNearDungeonDoor(x, y, z)
  return (prevAtDoor && nextInside) || (prevInside && nextAtDoor)
}

/** Rotate an absolute world point around the shared room center. */
export function rotateAroundInteriorCenter(x: number, y: number, z: number): InteriorPoint {
  const dx = x - INTERIOR_CENTER.x
  const dz = z - INTERIOR_CENTER.z
  return {
    x: INTERIOR_CENTER.x + dx * cosRotation - dz * sinRotation,
    y,
    z: INTERIOR_CENTER.z + dx * sinRotation + dz * cosRotation,
  }
}
