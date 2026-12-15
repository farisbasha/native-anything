import { HashRouter, Route, Routes } from 'react-router-dom';
import AppFooter from './components/AppFooter';
import AppNavigation from './components/AppNavigation';
import Article from './pages/Article';
import EditArticle from './pages/EditArticle';
import Home from './pages/Home';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import Profile from './pages/Profile';
import Register from './pages/Register';
import Settings from './pages/Settings';

// router.ts: createWebHashHistory() + the route table. Same paths, same names.
export default function App() {
  return (
    <HashRouter>
      <AppNavigation />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/my-feeds" element={<Home />} />
        <Route path="/tag/:tag" element={<Home />} />
        <Route path="/article/create" element={<EditArticle />} />
        <Route path="/article/:slug" element={<Article />} />
        <Route path="/article/:slug/edit" element={<EditArticle />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/profile/:username" element={<Profile />} />
        <Route path="/profile/:username/favorites" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <AppFooter />
    </HashRouter>
  );
}
