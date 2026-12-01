import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Music2, Upload, Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Volume2, Search, Trash2 } from 'lucide-react'
import { parseBlob } from 'music-metadata'
import './styles.css'

type Track = { id: string; name: string; artist: string; album: string; file: File; url: string }

function App() {
  const [tracks, setTracks] = useState<Track[]>([])
  const [current, setCurrent] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.8)
  const [query, setQuery] = useState('')
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState(false)
  const audio = useRef(new Audio())

  useEffect(() => {
    const a = audio.current
    a.volume = volume
    const time = () => setProgress(a.currentTime)
    const meta = () => setDuration(a.duration || 0)
    const ended = () => {
      if (repeat) { a.currentTime = 0; a.play(); return }
      setTracks(prev => {
        if (!prev.length) return prev
        const index = shuffle ? Math.floor(Math.random() * prev.length) : (current + 1) % prev.length
        playAt(index, prev)
        return prev
      })
    }
    a.addEventListener('timeupdate', time)
    a.addEventListener('loadedmetadata', meta)
    a.addEventListener('ended', ended)
    return () => {
      a.removeEventListener('timeupdate', time)
      a.removeEventListener('loadedmetadata', meta)
      a.removeEventListener('ended', ended)
    }
  }, [repeat, shuffle, current])

  async function addFiles(files: FileList | null) {
    if (!files) return
    const added: Track[] = []
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('audio/')) continue
      let artist = 'Unknown artist', album = 'Unknown album', name = file.name.replace(/\.[^.]+$/, '')
      try {
        const tags = await parseBlob(file)
        artist = tags.common.artist || artist
        album = tags.common.album || album
        name = tags.common.title || name
      } catch {}
      added.push({ id: crypto.randomUUID(), name, artist, album, file, url: URL.createObjectURL(file) })
    }
    setTracks(prev => [...prev, ...added])
  }

  function playAt(index: number, source = tracks) {
    if (index < 0 || index >= source.length) return
    const a = audio.current
    a.src = source[index].url
    a.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
    setCurrent(index)
  }

  function toggle() {
    if (current < 0 && tracks.length) return playAt(0)
    const a = audio.current
    if (a.paused) a.play().then(() => setPlaying(true))
    else { a.pause(); setPlaying(false) }
  }

  function next() {
    if (!tracks.length) return
    const index = shuffle ? Math.floor(Math.random() * tracks.length) : (current + 1) % tracks.length
    playAt(index)
  }

  function previous() {
    if (!tracks.length) return
    const index = shuffle ? Math.floor(Math.random() * tracks.length) : (current - 1 + tracks.length) % tracks.length
    playAt(index)
  }

  function removeTrack(index: number) {
    URL.revokeObjectURL(tracks[index].url)
    setTracks(prev => prev.filter((_, i) => i !== index))
    if (index === current) { audio.current.pause(); setPlaying(false); setCurrent(-1) }
  }

  const filtered = tracks.map((track, index) => ({ track, index })).filter(({ track }) =>
    `${track.name} ${track.artist} ${track.album}`.toLowerCase().includes(query.toLowerCase()))
  const active = tracks[current]

  return <main>
    <header><div className="brand"><Music2 /><span>Music</span></div><label className="upload"><Upload size={18}/> Add music<input type="file" accept="audio/*" multiple onChange={e => addFiles(e.target.files)} /></label></header>
    <section className="content">
      <div className="search"><Search size={18}/><input placeholder="Search music" value={query} onChange={e => setQuery(e.target.value)} /></div>
      {tracks.length === 0 ? <div className="empty"><div className="emptyIcon"><Music2 /></div><h1>Your music</h1><p>Add audio files to start listening.</p><label className="primary"><Upload size={18}/> Choose music<input type="file" accept="audio/*" multiple onChange={e => addFiles(e.target.files)} /></label></div> :
      <div className="trackList">{filtered.map(({ track, index }) => <button className={`track ${index === current ? 'active' : ''}`} key={track.id} onClick={() => playAt(index)}>
        <span className="cover"><Music2 /></span><span className="meta"><strong>{track.name}</strong><small>{track.artist} · {track.album}</small></span>
        {index === current && playing ? <Pause size={18}/> : <Play size={18}/>}<span className="delete" onClick={e => { e.stopPropagation(); removeTrack(index) }}><Trash2 size={16}/></span>
      </button>)}</div>}
    </section>
    {active && <footer><div className="now"><span className="cover"><Music2 /></span><span><strong>{active.name}</strong><small>{active.artist}</small></span></div>
      <div className="controls"><div className="buttons"><button className={shuffle ? 'on' : ''} onClick={() => setShuffle(v => !v)}><Shuffle /></button><button onClick={previous}><SkipBack /></button><button className="main" onClick={toggle}>{playing ? <Pause /> : <Play />}</button><button onClick={() => next()}><SkipForward /></button><button className={repeat ? 'on' : ''} onClick={() => setRepeat(v => !v)}><Repeat /></button></div>
      <div className="timeline"><span>{format(progress)}</span><input type="range" min="0" max={duration || 0} step="0.1" value={progress} onChange={e => { audio.current.currentTime = Number(e.target.value); setProgress(Number(e.target.value)) }} /><span>{format(duration)}</span></div></div>
      <div className="volume"><Volume2/><input type="range" min="0" max="1" step="0.05" value={volume} onChange={e => { const v = Number(e.target.value); setVolume(v); audio.current.volume = v }} /></div></footer>}
  </main>
}

function format(seconds: number) { if (!Number.isFinite(seconds)) return '0:00'; const m = Math.floor(seconds / 60); const s = Math.floor(seconds % 60); return `${m}:${s.toString().padStart(2, '0')}` }

createRoot(document.getElementById('root')!).render(<App />)
