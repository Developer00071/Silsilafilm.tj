import { USE_MOCKS } from '../api/config.js'

export default function Footer() {
  return (
    <footer className="footer">
      <p className="logo">Silsila<span>Film</span></p>
      <p>Данные о фильмах: Kinopoisk API Unofficial</p>
      {USE_MOCKS && <p className="footer__mock">Сайт работает на демонстрационных данных</p>}
    </footer>
  )
}
