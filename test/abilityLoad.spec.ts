import { readyFill, chargeLoadColor, slotBorderColor, CHARGE_PEAK, LOAD_CHARGE, LOAD_CHARGE_PEAK, LOAD_RECHARGE } from '../src/shared/abilityLoad'

describe('ability load bar fill', () => {
  it('is full when ready, empty when unavailable, and interpolates a cooldown', () => {
    expect(readyFill({ lastFireMs: 0, totalMs: 2000, nowMs: 1000 })).toBe(1)
    expect(readyFill({ lastFireMs: 1000, totalMs: 2000, nowMs: 1000, unavailable: true })).toBe(0)
    expect(readyFill({ lastFireMs: 1000, totalMs: 2000, nowMs: 1000 })).toBe(0)
    expect(readyFill({ lastFireMs: 1000, totalMs: 2000, nowMs: 2000 })).toBe(0.5)
    expect(readyFill({ lastFireMs: 1000, totalMs: 2000, nowMs: 3000 })).toBe(1)
    expect(readyFill({ lastFireMs: 1000, totalMs: 2000, nowMs: 5000 })).toBe(1)
  })
})

describe('charge load color', () => {
  it('is blue from the first frame of charge, not white, and gold only at the peak', () => {
    expect(chargeLoadColor(0)).toEqual(LOAD_CHARGE)
    expect(chargeLoadColor(0.01)).toEqual(LOAD_CHARGE)
    expect(chargeLoadColor(CHARGE_PEAK - 0.001)).toEqual(LOAD_CHARGE)
    expect(chargeLoadColor(CHARGE_PEAK)).toEqual(LOAD_CHARGE_PEAK)
    expect(chargeLoadColor(1)).toEqual(LOAD_CHARGE_PEAK)
    expect(LOAD_CHARGE).not.toEqual(LOAD_RECHARGE)
    expect(LOAD_CHARGE.b).toBeGreaterThan(LOAD_CHARGE.r)
    expect(LOAD_RECHARGE).toEqual({ r: 1, g: 1, b: 1, a: 0.75 })
  })

  it('uses a blue border at low charge, a white border on cooldown, and yellow when ready', () => {
    expect(slotBorderColor({ ready: false, fillColor: chargeLoadColor(0) })).toEqual({
      r: LOAD_CHARGE.r, g: LOAD_CHARGE.g, b: LOAD_CHARGE.b, a: 1,
    })
    expect(slotBorderColor({ ready: false, fillColor: LOAD_RECHARGE })).toEqual({ r: 1, g: 1, b: 1, a: 1 })
    expect(slotBorderColor({ ready: true })).toEqual({ r: 1, g: 212 / 255, b: 0, a: 1 })
  })
})
