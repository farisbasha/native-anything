import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import Footer from './components/Footer';
import Header from './components/Header';
import Article from './pages/Article';
import Auth from './pages/Auth';
import Editor from './pages/Editor';
import Home from './pages/Home';
import Profile from './pages/Profile';
import Settings from './pages/Settings';

// app.routes.ts. requireAuth sends signed-out visitors to /login; /login and /register are for signed-out visitors only.
// There is no catch-all route in the sample: an unknown URL shows only the header and the footer.
function RequireAuth({ children }: { children: React.ReactNode }) {
  const { state } = useAuth();
  return state === 'authenticated' ? children : <Navigate to="/login" replace />;
}
function GuestOnly({ children }: { children: React.ReactNode }) {
  const { state } = useAuth();
  return state === 'authenticated' ? null : children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Header />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/tag/:tag" element={<Home />} />
          <Route path="/login" element={<GuestOnly><Auth /></GuestOnly>} />
          <Route path="/register" element={<GuestOnly><Auth /></GuestOnly>} />
          <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
          <Route path="/profile/:username" element={<Profile />} />
          <Route path="/profile/:username/favorites" element={<Profile />} />
          <Route path="/editor" element={<RequireAuth><Editor /></RequireAuth>} />
          <Route path="/editor/:slug" element={<RequireAuth><Editor /></RequireAuth>} />
          <Route path="/article/:slug" element={<Article />} />
        </Routes>
        <Footer />
      </AuthProvider>
    </BrowserRouter>
  );
}
