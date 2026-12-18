import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { migrateFamilyReviews } from './reviews.js'

// 字族合併：主卡接手衍生字舊卡的複習進度（只在主卡沒有進度時）
migrateFamilyReviews()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
