// main.jsx
// Los estilos, lo primero: fijan el orden de las capas antes que el CSS de cualquier componente.
import './styles/pegatina.css'
import './styles/events.css'
import './index.css'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import SessionGate from './components/route/SessionGate'
import ProtectedRoute from './components/route/ProtectedRoute'
import Stats from './components/molecules/Stats'
import Auth from './components/atoms/AuthForm'
import Home from './components/molecules/Home'
import AdminRoute from './components/route/AdminRoute'
import Admin from './components/molecules/Admin'
import League from './components/molecules/League'
import Team from './components/molecules/Team'
import Prediction from './components/molecules/Prediction'
import User from './components/molecules/User'
import HallOfFlame from './components/molecules/HallOfFlame'
import Shop from './components/molecules/Shop'
import PachangaStanding from './components/molecules/PachangaStanding'
import IsGuilleWinning from './components/molecules/IsGuilleWinning'
import './components/atoms/AlertInfo' // Importamos para inicializar la configuración
import AlertProvider from './components/atoms/AlertInfo'
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './components/ui';
import { pauseWhileScrolling } from './utils/pauseWhileScrolling';

pauseWhileScrolling();

function Root() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AlertProvider>
          <BrowserRouter>
            <Routes>
              <Route path='/login' element={<Auth method={"login"} />} />
              <Route path='/' element={<SessionGate />}>
                <Route element={<ProtectedRoute />}>
                  <Route index element={<Home />} />
                  <Route path='/leagues' element={<League />} />
                  <Route path='/leagues/:id' element={<League />} />
                  <Route path='/estadisticas' element={<Stats />} />
                  <Route path='/clasificacion' element={<PachangaStanding />} />
                  <Route path='/pachanga' element={<PachangaStanding />} />
                  {/* <Route path='/teams' element={<Team />} />
                  <Route path='/teams/:id' element={<Team />} /> */}
                  <Route path='/predictions' element={<Prediction />} />
                  <Route path='/tienda' element={<Shop />} />
                  <Route path='/user' element={<User />} />
                  <Route path='/hall-of-flame' element={<HallOfFlame />} />
                  <Route path='/is-guille-winning' element={<IsGuilleWinning />} />
                </Route>
                <Route element={<AdminRoute />}>
                  <Route path='/admin' element={<Admin />} />
                </Route>
              </Route>
            </Routes>
          </BrowserRouter>
        </AlertProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

createRoot(document.getElementById('root')).render(<Root />);
