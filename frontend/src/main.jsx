import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import Builder from './pages/Builder.jsx'
import FormViewer from './pages/FormViewer.jsx'
import FormsDashboard from './pages/FormsDashboard.jsx'

const router = createBrowserRouter([
  { path: '/', element: <App />, errorElement: <div style={{padding:24}}>Something went wrong.</div> },
  { path: '/builder', element: <Builder /> },
  { path: '/forms', element: <FormsDashboard /> },
  { path: '/form/:id', element: <FormViewer /> },
]);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
