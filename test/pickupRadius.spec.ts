import { PICKUP_RADIUS, isWithinServerPickupRange } from '../src/server/pickupRadius'

describe('server flag pickup radius', () => {
  it('accepts the client 4.5 m prompt and the near-miss distances from live logs', () => {
    expect(isWithinServerPickupRange(4.5)).toBe(true)
    expect(isWithinServerPickupRange(4.53)).toBe(true)
    expect(isWithinServerPickupRange(PICKUP_RADIUS)).toBe(true)
  })

  it('rejects distances clearly outside the 0.25 m slack', () => {
    expect(PICKUP_RADIUS).toBe(4.75)
    expect(isWithinServerPickupRange(4.76)).toBe(false)
    expect(isWithinServerPickupRange(Number.NaN)).toBe(false)
  })
})
