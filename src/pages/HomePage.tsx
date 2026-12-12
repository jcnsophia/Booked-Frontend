import { Link } from 'react-router-dom';

export default function HomePage() {
  return (
    <main className="landing-page">
      <div className="landing-lockup">
        <h1>booked.</h1>
        <p>
          manage your collection with <strong>ease.</strong>
        </p>
        <Link to="/login">explore booked</Link>
      </div>
    </main>
  );
}