;(() => {

const $ = s => document.querySelector(s)
const $$ = s => document.querySelectorAll(s)

const CONDITIONS = {
  sunny: { icon: '☀️', label: 'Sunny', emoji: '☀️', particle: null },
  cloudy: { icon: '☁️', label: 'Cloudy', emoji: '☁️', particle: 'cloud-puff' },
  rainy: { icon: '🌧️', label: 'Rainy', emoji: '💧', particle: 'rain' },
  snowy: { icon: '❄️', label: 'Snowy', emoji: '❄️', particle: 'snow' },
  foggy: { icon: '🌫️', label: 'Foggy', emoji: '🌫️', particle: 'fog' },
  stormy: { icon: '⛈️', label: 'Stormy', emoji: '⚡', particle: 'storm' }
}

const ITEMS = [
  { id: 'umbrella', emoji: '☂️', label: 'Umbrella', helps: ['rainy', 'stormy'], msg: 'Yay! Now I\'m dry! ☂️' },
  { id: 'scarf', emoji: '🧣', label: 'Scarf', helps: ['snowy'], msg: 'So warm and cozy! 🧣' },
  { id: 'lemonade', emoji: '🍋', label: 'Lemonade', helps: ['sunny'], msg: 'Mmm, so refreshing! 🍋' },
  { id: 'book', emoji: '📖', label: 'Book', helps: ['cloudy'], msg: 'A good book for a cloudy day! 📖' },
  { id: 'flashlight', emoji: '🔦', label: 'Flashlight', helps: ['foggy'], msg: 'I can see clearly now! 🔦' },
  { id: 'teddy', emoji: '🧸', label: 'Teddy Bear', helps: ['stormy'], msg: 'I feel so safe now! 🧸' }
]

const WEATHER_CODES = {
  0: 'sunny',
  1: 'sunny', 2: 'cloudy', 3: 'cloudy',
  45: 'foggy', 48: 'foggy',
  51: 'rainy', 53: 'rainy', 55: 'rainy',
  56: 'snowy', 57: 'snowy',
  61: 'rainy', 63: 'rainy', 65: 'rainy',
  66: 'snowy', 67: 'snowy',
  71: 'snowy', 73: 'snowy', 75: 'snowy', 77: 'snowy',
  80: 'rainy', 81: 'rainy', 82: 'rainy',
  85: 'snowy', 86: 'snowy',
  95: 'stormy', 96: 'stormy', 99: 'stormy'
}

const state = {
  lat: null,
  lon: null,
  locationName: 'Loading...',
  condition: null,
  usedItems: new Set(),
  isGivingItem: false,
  hasGivenItem: false,
  mood: 'neutral'
}

let particlesInterval = null
let moodTimeout = null

function getWeatherIcon(code) {
  if (code === 0) return '☀️'
  if (code <= 3) return '☁️'
  if (code <= 48) return '🌫️'
  if (code <= 57) return '🌧️'
  if (code <= 77) return '❄️'
  if (code <= 86) return '🌧️'
  return '⛈️'
}

function codeToCondition(code) {
  return WEATHER_CODES[code] || 'cloudy'
}

function getReverseGeocodeUrl(lat, lon) {
  return `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`
}

function getWeatherUrl(lat, lon) {
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&timezone=auto`
}

function getLocation() {
  if (!navigator.geolocation) {
    fallbackLocation()
    return
  }
  const opts = { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  navigator.geolocation.getCurrentPosition(
    pos => {
      state.lat = pos.coords.latitude
      state.lon = pos.coords.longitude
      fetchWeather()
      try { fetchLocationName() } catch (_) {}
    },
    () => fallbackLocation(),
    opts
  )
}

function fallbackLocation() {
  state.lat = 37.7749
  state.lon = -122.4194
  state.locationName = 'San Francisco, CA'
  $('#location-text').textContent = state.locationName
  fetchWeather()
}

async function fetchLocationName() {
  try {
    const res = await fetch(getReverseGeocodeUrl(state.lat, state.lon))
    const data = await res.json()
    if (data) {
      const parts = [data.city || data.locality || data.village || data.town, data.principalSubdivision].filter(Boolean)
      if (parts.length) state.locationName = parts.join(', ')
      else if (data.countryName) state.locationName = data.countryName
      $('#location-text').textContent = state.locationName
    }
  } catch (_) {}
}

async function fetchWeather() {
  try {
    const res = await fetch(getWeatherUrl(state.lat, state.lon))
    const data = await res.json()
    if (data && data.current_weather) {
      const w = data.current_weather
      const code = w.weathercode
      const condition = codeToCondition(code)
      state.condition = condition
      const c = CONDITIONS[condition]
      $('#weather-icon').textContent = c.emoji + ' ' + c.icon
      $('#weather-text').textContent = c.label
      $('#temp-text').textContent = Math.round(w.temperature) + '°'
      renderCondition(condition)
      startParticles(condition)
    }
  } catch (_) {
    fallbackWeather()
  }
  document.title = state.condition ? CONDITIONS[state.condition].label + ' - Weather Chibi' : 'Weather Chibi'
}

function fallbackWeather() {
  state.condition = 'sunny'
  const c = CONDITIONS.sunny
  $('#weather-icon').textContent = c.emoji + ' ' + c.icon
  $('#weather-text').textContent = c.label
  renderCondition('sunny')
}

function renderCondition(condition) {
  const themeMap = {
    sunny: 'theme-sunny', cloudy: 'theme-cloudy', rainy: 'theme-rainy',
    snowy: 'theme-snowy', foggy: 'theme-foggy', stormy: 'theme-stormy'
  }
  $('#app').className = themeMap[condition] || ''
  const char = $('#character-wrapper')
  char.className = ''
  state.hasGivenItem = false
  state.usedItems.clear()
  updateItemTray()
  clearItemDisplay()
  showBubble(CONDITIONS[condition].emoji + ' Brr, can you help me?', 3000)
  setMood('sad', 0)
  void char.offsetWidth
  char.classList.add('sad')
}

function startParticles(condition) {
  if (particlesInterval) {
    clearInterval(particlesInterval)
    particlesInterval = null
  }
  const container = $('#particles')
  container.innerHTML = ''
  if (condition === 'sunny') return
  const cfg = {
    rainy: { type: 'rain', count: 50, interval: 150 },
    snowy: { type: 'snow', count: 30, interval: 300 },
    cloudy: { type: 'cloud-puff', count: 4, interval: 3000 },
    foggy: { type: 'fog', count: 6, interval: 2000 },
    stormy: { type: 'storm', count: 60, interval: 100 }
  }
  const c = cfg[condition]
  if (!c) return
  let total = 0
  const maxParticles = 150
  particlesInterval = setInterval(() => {
    if (total >= c.count * 3) total = 0
    if (container.children.length > maxParticles) return
    const p = document.createElement('div')
    p.className = 'particle ' + c.type
    p.style.left = Math.random() * 100 + '%'
    p.style.top = '-20px'
    if (c.type === 'snow') p.textContent = '❄️'
    if (c.type === 'cloud-puff') p.textContent = '☁️'
    if (c.type === 'fog') {
      p.style.width = (40 + Math.random() * 60) + 'px'
      p.style.top = (20 + Math.random() * 60) + '%'
    }
    if (c.type === 'storm') {
      p.style.width = '2px'
      p.style.background = 'rgba(180,200,255,0.9)'
    }
    const dur = c.type === 'rain' ? 0.6 + Math.random() * 0.4 : c.type === 'storm' ? 0.3 + Math.random() * 0.3 : 0
    if (dur) p.style.animationDuration = dur + 's'
    container.appendChild(p)
    total++
    setTimeout(() => p.remove(), 5000)
  }, c.interval)
}

function setMood(mood, delay = 500) {
  if (moodTimeout) clearTimeout(moodTimeout)
  const char = $('#character-wrapper')
  const eyes = $('#eyes')
  const mouth = $('#mouth')
  if (!eyes || !mouth) return
  moodTimeout = setTimeout(() => {
    state.mood = mood
    char.className = ''
    void char.offsetWidth
    if (mood === 'sad') {
      char.classList.add('sad')
      eyes.innerHTML = `
        <ellipse cx="77" cy="84" rx="7" ry="8" fill="#2C1810"/>
        <ellipse cx="123" cy="84" rx="7" ry="8" fill="#2C1810"/>
        <circle cx="79" cy="80" r="2.5" fill="white"/>
        <circle cx="125" cy="80" r="2.5" fill="white"/>
      `
      mouth.innerHTML = `<path d="M92,112 Q100,105 108,112" fill="none" stroke="#E8566B" stroke-width="2.5" stroke-linecap="round"/>`
    } else if (mood === 'happy') {
      char.classList.add('happy')
      eyes.innerHTML = `
        <ellipse cx="77" cy="82" rx="8" ry="10" fill="#2C1810"/>
        <ellipse cx="123" cy="82" rx="8" ry="10" fill="#2C1810"/>
        <circle cx="80" cy="77" r="3.5" fill="white"/>
        <circle cx="126" cy="77" r="3.5" fill="white"/>
        <circle cx="75" cy="84" r="1.5" fill="white" opacity="0.6"/>
        <circle cx="121" cy="84" r="1.5" fill="white" opacity="0.6"/>
      `
      mouth.innerHTML = `<path d="M90,103 Q100,116 110,103" fill="none" stroke="#E8566B" stroke-width="2.5" stroke-linecap="round"/>`
      setTimeout(() => {
        if (state.mood === 'happy') setMood('neutral', 0)
      }, 3000)
    } else {
      eyes.innerHTML = `
        <ellipse cx="77" cy="82" rx="8" ry="10" fill="#2C1810"/>
        <ellipse cx="123" cy="82" rx="8" ry="10" fill="#2C1810"/>
        <circle cx="80" cy="77" r="3.5" fill="white"/>
        <circle cx="126" cy="77" r="3.5" fill="white"/>
        <circle cx="75" cy="84" r="1.5" fill="white" opacity="0.6"/>
        <circle cx="121" cy="84" r="1.5" fill="white" opacity="0.6"/>
      `
      mouth.innerHTML = `<path d="M92,105 Q100,115 108,105" fill="none" stroke="#E8566B" stroke-width="2.5" stroke-linecap="round"/>`
    }
  }, delay)
}

function clearItemDisplay() {
  const slot = $('#item-slot')
  if (slot) slot.innerHTML = ''
}

function displayItem(itemId) {
  const slot = $('#item-slot')
  if (!slot) return
  const existing = slot.querySelector('use')
  if (existing) {
    const href = existing.getAttribute('href')
    if (href === '#' + itemId) return
  }
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use')
  use.setAttribute('href', '#' + itemId)
  slot.innerHTML = ''
  slot.appendChild(use)
  const item = ITEMS.find(i => i.id === itemId)
  if (item) showBubble(item.msg, 2500)
}

function showBubble(text, duration = 2000) {
  const bubble = $('#bubble')
  const bubbleText = $('#bubble-text')
  if (!bubble || !bubbleText) return
  bubble.classList.remove('hidden', 'show')
  void bubble.offsetWidth
  bubbleText.textContent = text
  bubble.classList.add('show')
  clearTimeout(bubble._timeout)
  bubble._timeout = setTimeout(() => {
    bubble.classList.remove('show')
    bubble.classList.add('hidden')
  }, duration)
}

function createItemTray() {
  const container = $('#items')
  if (!container) return
  container.innerHTML = ''
  ITEMS.forEach(item => {
    const btn = document.createElement('button')
    btn.className = 'item-btn'
    btn.dataset.id = item.id
    btn.innerHTML = `
      <span class="item-emoji">${item.emoji}</span>
      <span class="item-label">${item.label}</span>
    `
    btn.addEventListener('click', () => giveItem(item.id))
    container.appendChild(btn)
  })
}

function updateItemTray() {
  $$('.item-btn').forEach(btn => {
    const id = btn.dataset.id
    const item = ITEMS.find(i => i.id === id)
    if (!item) return
    btn.classList.remove('highlight', 'used', 'disabled')
    if (!state.condition) return
    if (item.helps.includes(state.condition)) {
      if (state.usedItems.has(id)) {
        btn.classList.add('used')
      } else {
        btn.classList.add('highlight')
      }
    }
  })
}

function giveItem(itemId) {
  if (state.isGivingItem) return
  const item = ITEMS.find(i => i.id === itemId)
  if (!item || !state.condition) return
  const helps = item.helps.includes(state.condition)

  state.isGivingItem = true
  state.usedItems.add(itemId)
  updateItemTray()
  displayItem(itemId)

  const char = $('#character-wrapper')
  char.className = ''
  void char.offsetWidth

  if (helps) {
    state.hasGivenItem = true
    char.classList.add('dance')
    showBubble(item.msg, 2500)
    setMood('happy', 100)
    createHearts()
  } else {
    char.classList.add('happy')
    showBubble('Hehe, thanks! Though I wish you gave me something useful... 🙈', 3000)
    setMood('happy', 100)
  }

  setTimeout(() => {
    if (!helps) {
      state.usedItems.delete(itemId)
      updateItemTray()
    }
    state.isGivingItem = false
    if (!state.hasGivenItem) {
      char.className = ''
      void char.offsetWidth
      char.classList.add('sad')
    }
  }, 2000)
}

function createHearts() {
  const scene = $('#scene')
  for (let i = 0; i < 8; i++) {
    const heart = document.createElement('div')
    heart.textContent = ['💕', '💖', '💗', '🌸', '✨'][Math.floor(Math.random() * 5)]
    heart.style.cssText = `
      position: absolute;
      font-size: ${16 + Math.random() * 20}px;
      left: ${20 + Math.random() * 60}%;
      top: ${30 + Math.random() * 40}%;
      pointer-events: none;
      z-index: 10;
      animation: heart-float 1.5s ease-out forwards;
    `
    scene.appendChild(heart)
    setTimeout(() => heart.remove(), 1500)
  }
}

const styleSheet = document.createElement('style')
styleSheet.textContent = `
  @keyframes heart-float {
    0% { transform: translateY(0) scale(0); opacity: 1; }
    50% { transform: translateY(-60px) scale(1.2); opacity: 0.8; }
    100% { transform: translateY(-120px) scale(0.8); opacity: 0; }
  }
`
document.head.appendChild(styleSheet)

function init() {
  createItemTray()
  getLocation()
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js')
  }
  setInterval(fetchWeather, 300000)
  setTimeout(() => {
    const loading = $('#loading')
    if (loading) loading.classList.add('hide')
  }, 1500)
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init)
} else {
  init()
}

})()
