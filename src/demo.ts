// Dev-only fake Bluesky session so the signed-in UI can be previewed locally
// with http://127.0.0.1:5173/?demo&date=2026-12-09 — never included in production builds.
import type { Session } from './auth'

export function demoSession(): Session {
  const records = new Map<string, unknown>()
  const key = (c: string, r: string) => `${c}/${r}`
  const date = new URLSearchParams(location.search).get('date') ?? ''
  const upTo = date.slice(5, 7) === '12' ? Number(date.slice(8)) - 1 : 0
  for (let d = 1; d <= upTo; d++) {
    if (d === 4) continue
    records.set(key('io.github.911idonotcode.runadvent.day', `2026-${String(d).padStart(2, '0')}`), {
      year: 2026, day: d, distanceMeters: 1609 * (1 + (d % 4)), durationSeconds: 600 * (1 + (d % 4)), completedAt: new Date().toISOString(),
    })
  }
  const teamNames = [{ name: 'Hill Hustlers', emoji: '🏔️', level: 'easy' }, { name: 'Cocoa Crew', emoji: '☕', level: 'intermediate' }]
  teamNames.forEach((t, i) => records.set(key('io.github.911idonotcode.runadvent.team', `tdemo${i + 1}`), { ...t, createdAt: '' }))
  if (new URLSearchParams(location.search).has('demo-teams')) {
    records.set(key('io.github.911idonotcode.runadvent.profile', 'self'), {
      name: 'Andres Castañeda', units: 'mi', acceptedTerms: true, createdAt: '',
      teams: ['at://did:plc:demo/io.github.911idonotcode.runadvent.team/tdemo1', 'at://did:plc:demo/io.github.911idonotcode.runadvent.team/tdemo2'],
    })
  }
  const repo = {
    getRecord: async ({ collection, rkey }: any) => {
      const v = records.get(key(collection, rkey))
      if (!v) throw new Error('not found')
      return { data: { value: v } }
    },
    putRecord: async ({ collection, rkey, record }: any) => {
      records.set(key(collection, rkey), record)
      return { data: { uri: `at://did:plc:demo/${collection}/${rkey}` } }
    },
    deleteRecord: async ({ collection, rkey }: any) => void records.delete(key(collection, rkey)),
    listRecords: async ({ collection }: any) => ({
      data: {
        records: [...records].filter(([k]) => k.startsWith(collection + '/')).map(([k, value]) => ({ uri: `at://did:plc:demo/${k}`, value })),
      },
    }),
    applyWrites: async ({ writes }: any) => writes.forEach((w: any) => records.delete(key(w.collection, w.rkey))),
  }
  const agent = {
    com: { atproto: { repo, identity: { resolveHandle: async () => ({ data: { did: 'did:plc:host' } }) } } },
    getProfile: async () => ({ data: { displayName: 'Andres Castañeda', handle: 'demo.bsky.social' } }),
    uploadBlob: async (bytes: Uint8Array) => ({ data: { blob: { demoUrl: URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'image/jpeg' })) } } }),
    deletePost: async () => {},
    post: async () => ({ uri: 'at://did:plc:demo/app.bsky.feed.post/3demo' }),
  }
  return { did: 'did:plc:demo', agent: agent as any, oauth: { signOut: async () => {} } as any }
}

export const DEMO_TEAMS = ['at://did:plc:demo/io.github.911idonotcode.runadvent.team/tdemo1', 'at://did:plc:demo/io.github.911idonotcode.runadvent.team/tdemo2']

const NAMES = ['Priya N.', 'Marcus Lee', 'Jo', 'Sam Okafor', 'Lena Fischer', 'Dev Patel', 'Rosa M.', 'Tomás Ruiz', 'Kai', 'Bea Thompson', 'Noor A.', 'Chris P.']

function people() {
  return NAMES.map((name, i) => ({
    did: `did:plc:demo${i}`,
    handle: `${name.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '')}.bsky.social`,
    name,
    doors: (i * 7) % 11,
    streak: [5, 0, 2, 1, 8, 0, 3, 0, 2, 0, 4, 0][i],
    meters: ((i * 7) % 11) * 4200,
    isYou: false,
    // first 5 on team 1, 4–7 on team 2 (4 is on both), the rest solo
    teams: [...(i < 5 ? [DEMO_TEAMS[0]] : []), ...(i >= 4 && i < 8 ? [DEMO_TEAMS[1]] : [])],
  }))
}

export async function demoPhotos(members: { did: string; name: string; isYou: boolean }[], today: number) {
  const { drawCard } = await import('./share')
  const palettes = [['#f6a96b', '#6b4f8c'], ['#8fd3f4', '#2b4c7e'], ['#ffd27a', '#c2410c'], ['#b7e4c7', '#1b4332'], ['#f9c6d0', '#6d2e46'], ['#cbd5e1', '#334155']]
  const acts = ['run', 'run', 'run', 'strength', 'run', 'cycle', 'run', 'swim'] as const
  const photo = async (seed: number) => {
    const c = new OffscreenCanvas(600, 750)
    const g = c.getContext('2d')!
    const [a, b] = palettes[seed % palettes.length]
    const grad = g.createLinearGradient(0, 0, 0, 750)
    grad.addColorStop(0, a)
    grad.addColorStop(1, b)
    g.fillStyle = grad
    g.fillRect(0, 0, 600, 750)
    g.fillStyle = 'rgba(255,255,255,.55)'
    g.beginPath()
    g.arc(140 + (seed * 97) % 320, 200, 70, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = 'rgba(20,30,40,.75)'
    g.beginPath()
    g.moveTo(0, 750); g.lineTo(220, 470); g.lineTo(380, 470); g.lineTo(600, 750); g.fill()
    g.beginPath(); g.arc(300, 400, 26, 0, Math.PI * 2); g.fill()
    g.fillRect(288, 425, 24, 70)
    return createImageBitmap(c)
  }
  const out: Record<string, { day: number; uri: string; thumb: string; full: string; alt: string; rec: any }[]> = {}
  const logs: Record<string, any[]> = {}
  let seed = 0
  for (const m of members) {
    const n = m.isYou ? Math.max(0, today - 1) : 3 + (m.name.length % 5)
    const daysDone = Array.from({ length: Math.min(n, today) }, (_, i) => Math.max(1, today - i)).reverse()
    logs[m.did] = []
    out[m.did] = []
    for (const day of daysDone) {
      seed++
      const activity = acts[seed % acts.length]
      const rec = activity === 'run'
        ? { year: 2026, day, distanceMeters: 1609 * (1.5 + (seed % 5)), durationSeconds: 540 * (1.5 + (seed % 5)), completedAt: '' }
        : { year: 2026, day, activity, distanceMeters: 0, durationSeconds: 60 * (20 + (seed % 4) * 10), completedAt: '' }
      const posted = seed % 3 !== 0
      if (posted) (rec as any).postUri = `at://${m.did}/app.bsky.feed.post/demo${day}`
      logs[m.did].push(rec)
      if (!posted || out[m.did].length >= 4) continue
      const canvas = document.createElement('canvas')
      await drawCard(canvas, { rec: rec as any, units: 'mi', streak: 1 + (seed % 6), doors: day, photo: await photo(seed), handle: m.name.split(' ')[0].toLowerCase() + '.bsky.social' })
      const url = canvas.toDataURL('image/jpeg', 0.7)
      const kinds = ['heart', 'thumbs', 'highfive', 'smile'] as const
      const others = members.filter((x) => x.did !== m.did && !x.isYou)
      const reactions: Record<string, { did: string; name: string }[]> = {}
      others.forEach((o, i) => {
        if ((seed + i) % 3 === 0) return
        const k = kinds[(seed + i * 2) % kinds.length]
        ;(reactions[k] ??= []).push({ did: o.did, name: o.name })
      })
      out[m.did].push({ day, uri: (rec as any).postUri, thumb: url, full: url, alt: `${m.name}, day ${day}`, rec, reactions } as any)
    }
    out[m.did].sort((a, b) => b.day - a.day)
  }
  return { posts: out, logs }
}

export function demoMembers(selfDid: string, myTeams: string[]) {
  return [
    { did: selfDid, handle: 'acastanedalife.bsky.social', name: 'Andres Castañeda', doors: 0, streak: 0, meters: 0, isYou: true, teams: myTeams },
    ...people()
      .map((p) => ({ ...p, teams: p.teams.filter((t) => myTeams.includes(t)) }))
      .filter((p) => p.teams.length),
  ]
}

export function demoEveryone(selfDid: string, myTeams: string[]) {
  return [{ did: selfDid, handle: 'acastanedalife.bsky.social', name: 'Andres Castañeda', doors: 0, streak: 0, meters: 0, isYou: true, teams: myTeams }, ...people()]
}
