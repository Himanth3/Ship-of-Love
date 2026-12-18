import { UserDetailsForm } from '../components/UserDetailsForm'

export function UserDetails() {
  return (
    <section className="details">
      <div className="panel form-panel">
        <div className="eyebrow">
          <span />
          Love Edition
          <span />
        </div>
        <h1 className="heading">Your story</h1>
        <UserDetailsForm />
      </div>
    </section>
  )
}
