import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, Outlet, Link } from 'react-router-dom';
import { useAuth } from './AuthContext';
import Navbar from './components/Navbar';
import { Loading, Empty } from './components/UI';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Documents from './pages/Documents';
import StudentHome from './pages/StudentHome';
import ReviewQueue from './pages/ReviewQueue';
import Archive from './pages/Archive';
import Upload from './pages/Upload';
import Search from './pages/Search';
const Viewer = lazy(() => import('./pages/Viewer'));
const Graph = lazy(() => import('./pages/Graph'));
import AuditLog from './pages/AuditLog';
import Users from './pages/Users';
import Account from './pages/Account';
function Shell() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <>
      <Navbar />
      <main className="workspace">
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="footer">
        <span>Folio / A considered home for your records.</span>
        <span>Department document hub</span>
      </footer>
    </>
  );
}
function Gate({ roles, children }) {
  const { user } = useAuth();
  return roles.includes(user.role) ? (
    children
  ) : (
    <Empty
      title="This page is restricted"
      text="Your account does not have access to this workspace."
      action={
        <Link className="button" to="/">
          Back home
        </Link>
      }
    />
  );
}
function Home() {
  const { user } = useAuth();
  return user.role === 'Student' ? <StudentHome /> : <Dashboard />;
}
const writers = ['Admin', 'Faculty', 'Staff'];
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Shell />}>
        <Route index element={<Home />} />
        <Route path="documents" element={<Documents />} />
        <Route path="documents/:id" element={<Viewer />} />
        <Route path="search" element={<Search />} />
        <Route
          path="upload"
          element={
            <Gate roles={writers}>
              <Upload />
            </Gate>
          }
        />
        <Route
          path="review"
          element={
            <Gate roles={writers}>
              <ReviewQueue />
            </Gate>
          }
        />
        <Route
          path="archive"
          element={
            <Gate roles={writers}>
              <Archive />
            </Gate>
          }
        />
        <Route path="graph" element={<Graph />} />
        <Route
          path="audit"
          element={
            <Gate roles={['Admin']}>
              <AuditLog />
            </Gate>
          }
        />
        <Route
          path="users"
          element={
            <Gate roles={['Admin']}>
              <Users />
            </Gate>
          }
        />
        <Route path="account" element={<Account />} />
        <Route
          path="*"
          element={
            <Empty title="This page could not be found" action={<Link to="/">Return home</Link>} />
          }
        />
      </Route>
    </Routes>
  );
}
