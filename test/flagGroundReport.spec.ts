import {
  resolveServerInitiatedGroundTarget,
  shouldTriggerWaterRespawn,
  FLAG_GROUND_REPORT_PADDING,
} from '../src/server/flagGroundReport'

/** Production numbers from serverState / waterLook, pinned so a drift is caught. */
const FLAG_MIN_Y = 49.5
const SCENE_FLOOR_Y = 48
const WATER_SURFACE_Y = 49.58
const STUB_TARGET_Y = Math.max(FLAG_MIN_Y, SCENE_FLOOR_Y)

describe('server-initiated ground reports (lightning, disconnect, stale carrier)', () => {
  const stubCurrent = {
    currentTargetY: STUB_TARGET_Y,
    stubTargetY: STUB_TARGET_Y,
    minY: FLAG_MIN_Y,
    waterSurfaceY: WATER_SURFACE_Y,
  }

  describe('when a lightning drop starts a stub fall and an honest land report arrives', () => {
    const dropBaselineY = 80
    let decision: ReturnType<typeof resolveServerInitiatedGroundTarget>

    beforeEach(() => {
      // Client sends hitY + 0.2 rest offset; land well above the water line.
      decision = resolveServerInitiatedGroundTarget({
        ...stubCurrent,
        reportedY: 79.2,
        dropBaselineY,
      })
    })

    it('should accept the report so the flag can land on terrain', () => {
      expect(decision.accept).toBe(true)
    })

    it('should settle at the reported ground plus padding, not above the drop', () => {
      expect(decision.accept && decision.newTarget).toBe(79.2 + FLAG_GROUND_REPORT_PADDING)
    })
  })

  describe('when the report would raise the flag above the drop baseline', () => {
    let decision: ReturnType<typeof resolveServerInitiatedGroundTarget>

    beforeEach(() => {
      decision = resolveServerInitiatedGroundTarget({
        ...stubCurrent,
        reportedY: 95,
        dropBaselineY: 80,
      })
    })

    it('should still accept, but clamp to the drop height', () => {
      expect(decision.accept).toBe(true)
      expect(decision.accept && decision.newTarget).toBe(80)
    })
  })

  describe('when the report hits the scene floor under the water', () => {
    let decision: ReturnType<typeof resolveServerInitiatedGroundTarget>

    beforeEach(() => {
      // Client reports SCENE_FLOOR_Y + 0.2, the usual moat-floor hit.
      decision = resolveServerInitiatedGroundTarget({
        ...stubCurrent,
        reportedY: SCENE_FLOOR_Y + 0.2,
        dropBaselineY: 80,
      })
    })

    it('should reject the report so the stub fall still drowns the flag', () => {
      expect(decision).toEqual({ accept: false, reason: 'no-improvement' })
    })
  })

  describe('when a later report tries to raise an already settled land target', () => {
    let decision: ReturnType<typeof resolveServerInitiatedGroundTarget>

    beforeEach(() => {
      decision = resolveServerInitiatedGroundTarget({
        reportedY: 90,
        dropBaselineY: 80,
        currentTargetY: 70,
        stubTargetY: STUB_TARGET_Y,
        minY: FLAG_MIN_Y,
        waterSurfaceY: WATER_SURFACE_Y,
      })
    })

    it('should refuse the raise', () => {
      expect(decision).toEqual({ accept: false, reason: 'no-improvement' })
    })
  })

  describe('when a later report lowers an already settled land target', () => {
    let decision: ReturnType<typeof resolveServerInitiatedGroundTarget>

    beforeEach(() => {
      decision = resolveServerInitiatedGroundTarget({
        reportedY: 64.5,
        dropBaselineY: 80,
        currentTargetY: 70,
        stubTargetY: STUB_TARGET_Y,
        minY: FLAG_MIN_Y,
        waterSurfaceY: WATER_SURFACE_Y,
      })
    })

    it('should accept the lower target', () => {
      expect(decision.accept).toBe(true)
      expect(decision.accept && decision.newTarget).toBe(64.5 + FLAG_GROUND_REPORT_PADDING)
    })
  })
})

describe('water respawn trigger', () => {
  const base = {
    waterSurfaceY: WATER_SURFACE_Y,
    stubTargetY: STUB_TARGET_Y,
  }

  describe('when a lightning drop is still falling toward the gravity stub', () => {
    it('should not treat crossing the water line as a water landing', () => {
      // This is the bug: the stub is 49.5, so every un-settled fall eventually
      // passes 49.58 and used to blink-respawn the flag as if it had landed
      // in the moat, even over dry land.
      expect(shouldTriggerWaterRespawn({
        ...base,
        currentAnchorY: 49.4,
        fallActive: true,
        targetY: STUB_TARGET_Y,
      })).toBe(false)
    })
  })

  describe('when that stub fall completes with no land report', () => {
    it('should start the water respawn (the flag really landed in the moat or on the floor under it)', () => {
      expect(shouldTriggerWaterRespawn({
        ...base,
        currentAnchorY: STUB_TARGET_Y,
        fallActive: false,
        targetY: STUB_TARGET_Y,
      })).toBe(true)
    })
  })

  describe('when a land report has already raised the target above the water line', () => {
    it('should not trigger if the flag is still above water', () => {
      expect(shouldTriggerWaterRespawn({
        ...base,
        currentAnchorY: 79.5,
        fallActive: true,
        targetY: 79.7,
      })).toBe(false)
    })
  })

  describe('when a dropped flag is already at rest at or below the water line', () => {
    it('should trigger (for example a drop that started already in the water)', () => {
      expect(shouldTriggerWaterRespawn({
        ...base,
        currentAnchorY: 49.4,
        fallActive: false,
        targetY: STUB_TARGET_Y,
      })).toBe(true)
    })
  })
})
