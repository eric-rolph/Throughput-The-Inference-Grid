;(() => {
const scriptUrl = globalThis.document?.currentScript?.src || globalThis.document?.baseURI
// Short stereo effects from the original Signal Arcade sessions. Times are
// seconds in the decoded recording. Each cue has gain, retrigger gap and takes.
const cuts = {
  "click": [0.102,0.063,[[0.07,0.077667],[0.217667,0.09],[0.377667,0.084917]]],
  "link": [0.142,0.076,[[0.532583,0.208208],[0.810792,0.178437],[1.059229,0.134437]]],
  "unlink": [0.116,0.095,[[1.263667,0.089896],[1.423563,0.108708],[1.602271,0.276792]]],
  "install": [0.146,0.102,[[1.949062,0.406708],[2.425771,0.1745],[2.670271,0.334875]]],
  "warning": [0.119,0.61,[[3.075146,0.458604],[3.60375,0.507062]]],
  "recover": [0.107,0.47,[[4.180813,0.097833],[4.348646,0.35]]],
  "deliver": [0.081,0.41,[[4.768646,0.258104],[5.09675,0.34]]],
  "place": [0.138,0.064,[[5.50675,0.159],[5.73575,0.107458],[5.913208,0.159]]],
  "belt": [0.097,0.108,[[6.142208,0.165],[6.377208,0.165],[6.612208,0.165]]],
  "rotate": [0.11,0.086,[[6.847208,0.2],[7.117208,0.194146],[7.381354,0.2]]],
  "research": [0.068,0.32,[[7.651354,0.638208],[8.359562,0.357708]]],
  "switch": [0.11,0.055,[[8.787271,0.065083],[8.922354,0.074479],[9.066833,0.092979]]]
}

class Foley {
  constructor(ctx, output) {
    this.ctx = ctx
    this.output = output
    this.active = new Set()
    this.turn = new Map()
    this.last = new Map()
    this.ready = this.load()
  }

  async load() {
    if (!this.ctx.decodeAudioData) return false
    try {
      const res = await fetch(new URL('foley-9700702eba.mp3', scriptUrl))
      if (!res.ok) return false
      const buffer = await this.ctx.decodeAudioData(await res.arrayBuffer())
      if (buffer.numberOfChannels !== 2 || buffer.duration < 9.1978) return false
      this.buffer = buffer
      return true
    } catch {
      // Recorded detail is optional. Keep the game's original sound intact.
      return false
    }
  }

  play(id, amount = 1, pan = 0, rate = 1) {
    const ctx = this.ctx
    if (!this.buffer || ctx.state !== 'running' || this.active.size >= 6 ||
        !(amount > 0) || !Object.hasOwn(cuts, id)) return false
    const [level, gap, takes] = cuts[id]
    const now = ctx.currentTime
    if (now - this.last.get(id) < gap) return false

    // Never feed audio choices back into the game's random stream.
    const index = this.turn.get(id) || 0
    const [start, length] = takes[index]
    let src, gain, position
    const release = () => {
      this.active.delete(src)
      src?.disconnect()
      gain?.disconnect()
      position?.disconnect()
    }
    try {
      src = ctx.createBufferSource()
      src.buffer = this.buffer
      src.playbackRate.value = Math.max(0.72, Math.min(1.35, rate))
      gain = ctx.createGain()
      gain.gain.value = level * Math.min(amount, 1.5)
      src.connect(gain)
      if (pan && ctx.createStereoPanner) {
        position = ctx.createStereoPanner()
        position.pan.value = Math.max(-1, Math.min(1, pan))
        gain.connect(position)
      }
      ;(position || gain).connect(this.output)
      src.onended = release
      this.active.add(src)
      src.start(now, start, length)
      this.turn.set(id, (index + 1) % takes.length)
      this.last.set(id, now)
      return true
    } catch {
      release()
      return false
    }
  }

  stop() {
    for (const src of this.active) {
      try { src.stop() } catch {}
      src.onended?.()
    }
    this.last.clear()
  }
}

if (typeof window !== 'undefined') window.GridFoley = Foley
})()
