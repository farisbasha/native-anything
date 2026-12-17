import Profile from "@/views/Profile";

// The original's `<Route path="profile/:username" element={<Profile />}>` with an <Outlet />: a layout that receives the child page.
export default function ProfileLayout({ children }) {
  return <Profile>{children}</Profile>;
}
