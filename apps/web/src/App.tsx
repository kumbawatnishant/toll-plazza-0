import { useState } from 'react'
import { TollCollectionForm } from './components/TollCollectionForm'
import { TollCollectionReports } from './components/TollCollectionReports'

function App() {
  const [activeTab, setActiveTab] = useState<'form' | 'reports'>('form')
  const [user, setUser] = useState<string | null>(() => localStorage.getItem('toll_user'))
  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  const [loginError, setLoginError] = useState('')

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoginError('')
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginForm),
      })
      const data = await response.json()
      if (data.success) {
        localStorage.setItem('toll_user', data.username)
        setUser(data.username)
      } else {
        setLoginError(data.message)
      }
    } catch (error) {
      setLoginError('Failed to connect to the server')
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('toll_user')
    setUser(null)
    setLoginForm({ username: '', password: '' })
  }

  if (!user) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#f4f4f4' }}>
        <form onSubmit={handleLogin} style={{ backgroundColor: '#fff', padding: '30px', borderRadius: '5px', boxShadow: '0 2px 10px rgba(0,0,0,0.1)', width: '300px' }}>
          <h2 style={{ textAlign: 'center', marginBottom: '20px', color: '#333' }}>POS Login</h2>
          {loginError && <p style={{ color: 'red', textAlign: 'center', fontSize: '14px' }}>{loginError}</p>}
          <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Username:</label>
          <input type="text" value={loginForm.username} onChange={e => setLoginForm({...loginForm, username: e.target.value})} required style={{ width: '100%', padding: '10px', marginBottom: '15px', border: '1px solid #ccc', borderRadius: '4px', boxSizing: 'border-box' }} />
          <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Password:</label>
          <input type="password" value={loginForm.password} onChange={e => setLoginForm({...loginForm, password: e.target.value})} required style={{ width: '100%', padding: '10px', marginBottom: '20px', border: '1px solid #ccc', borderRadius: '4px', boxSizing: 'border-box' }} />
          <button type="submit" style={{ width: '100%', padding: '10px', backgroundColor: '#007bff', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '16px' }}>Login</button>
        </form>
      </div>
    )
  }

  return (
    <div>
      <div style={{ backgroundColor: '#222', padding: '10px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '15px' }}>
          <button 
            onClick={() => setActiveTab('form')}
            style={{ padding: '8px 16px', cursor: 'pointer', backgroundColor: activeTab === 'form' ? '#28a745' : '#444', color: '#fff', border: 'none', borderRadius: '4px' }}>
            Toll Collection
          </button>
          <button 
            onClick={() => setActiveTab('reports')}
            style={{ padding: '8px 16px', cursor: 'pointer', backgroundColor: activeTab === 'reports' ? '#007bff' : '#444', color: '#fff', border: 'none', borderRadius: '4px' }}>
            Reports
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', color: '#fff' }}>
          <span>Welcome, <strong>{user}</strong></span>
          <button onClick={handleLogout} style={{ padding: '6px 12px', backgroundColor: '#dc3545', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Logout</button>
        </div>
      </div>
      {activeTab === 'form' ? <TollCollectionForm /> : <TollCollectionReports />}
    </div>
  )
}

export default App