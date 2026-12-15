import JoinPanel from './JoinPanel.jsx'
import './household.css'

export default function JoinHouseholdScreen({ token }) {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <h1>Hearthside</h1>
        </div>
        <h2>Join a household</h2>
        <JoinPanel token={token} onJoined={() => window.location.assign('/')} />
        <p className="hh-muted"><a href="/">Not now</a></p>
      </div>
    </div>
  )
}
