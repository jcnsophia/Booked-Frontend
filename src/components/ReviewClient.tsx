import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';

export type BookReview = {
  id: string;
  headline: string;
  body?: string | null;
  rating: number;
  date: string;
};

export default function ReviewClient({
  book,
  reviews,
  onAddReview,
}: {
  book: {
    id: number;
    title: string;
    author: string;
    category?: string;
    isbn?: string;
    availableCopies?: number;
    totalCopies?: number;
    image: string | null;
  };
  reviews: BookReview[];
  onAddReview: (review: { rating: number; body: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [body, setBody] = useState('');
  const [error, setError] = useState('');

  const activeStars = hoveredRating || rating;

  let currentUser: { name?: string; avatar?: string | null } = {};
  try {
    currentUser = JSON.parse(localStorage.getItem('user') || '{}') || {};
  } catch {}

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (rating < 1 || rating > 5) {
      setError('Please select a rating between 1 and 5 stars.');
      return;
    }
    onAddReview({ rating, body: body.trim() });
    setRating(0);
    setHoveredRating(0);
    setBody('');
    setError('');
    setOpen(false);
  }

  return (
    <main className="review-page">
      <header className="library-header">
        <Link to="/library" className="small-logo">
          booked.
        </Link>
        <Link
          to="/library"
          className="search-control"
          style={{ textDecoration: 'none' }}
        >
          <span>search here</span>
          <img
            src="/booked/46da2b57704b5b49.svg"
            alt=""
            width={16}
            height={16}
          />
        </Link>
        <Link to="/library" className="filter-button">
          filter{' '}
          <img
            src="/booked/6c0fdb5b1d4e917e.svg"
            alt=""
            width={16}
            height={16}
          />
        </Link>
        <Link to="/library" className="primary-button add-button">
          + add book
        </Link>
        <Link
          to="/library"
          className="review-avatar"
          aria-label="Back to library"
          style={{
            width: 64,
            height: 64,
            borderRadius: '999px',
            background: currentUser.avatar ? 'transparent' : '#3d46a5',
            color: '#fff',
            fontWeight: 700,
            fontSize: '1.25rem',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            textDecoration: 'none',
            border: 'none',
            overflow: 'hidden',
          }}
        >
          {currentUser.avatar ? (
            <img
              src={currentUser.avatar}
              alt="Profile"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            (currentUser.name?.[0] || 'U').toUpperCase()
          )}
        </Link>
      </header>

      <Link className="back-link" to="/library">
        ←&nbsp; Back to library
      </Link>

      <div className="review-layout">
        <aside
          className="detail-cover"
          style={{ background: 'transparent', boxShadow: 'none' }}
        >
          {book.image ? (
            <img
              src={book.image}
              alt={`${book.title} cover`}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                background: 'transparent',
              }}
            />
          ) : (
            <span
              style={{
                background: 'transparent',
                border: '1px solid rgba(44, 62, 145, 0.25)',
              }}
            >
              booked.
            </span>
          )}
        </aside>

        <section className="review-content">
          <div>
            <h1>{book.title}</h1>
            <p className="detail-author">
              {book.author}
              {book.category ? ` • ${book.category}` : ''}
              {book.isbn ? ` • ISBN ${book.isbn}` : ''}
            </p>
          </div>

          <div className="reviews-heading">
            <h2>Reader reviews</h2>
            <button
              type="button"
              className="primary-button"
              onClick={() => {
                setError('');
                setOpen(true);
              }}
            >
              Add review
            </button>
          </div>

          <div className="review-list">
            {reviews.length ? (
              reviews.map((review) => {
                const isCurrentUser =
                  currentUser.name &&
                  review.headline.toLowerCase() ===
                    currentUser.name.toLowerCase();
                return (
                  <article className="review-card" key={review.id}>
                    <header>
                      <span
                        aria-hidden="true"
                        style={{
                          width: 31,
                          height: 31,
                          borderRadius: '999px',
                          background:
                            isCurrentUser && currentUser.avatar
                              ? 'transparent'
                              : '#3d46a5',
                          color: '#fff',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          overflow: 'hidden',
                        }}
                      >
                        {isCurrentUser && currentUser.avatar ? (
                          <img
                            src={currentUser.avatar}
                            alt=""
                            style={{
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover',
                            }}
                          />
                        ) : (
                          (review.headline?.[0] || 'R').toUpperCase()
                        )}
                      </span>
                      <strong>{review.headline}</strong>
                      <span>{review.date}</span>
                      <span
                        className="review-stars"
                        style={{ color: '#eebd60' }}
                        aria-label={`${review.rating} out of 5 stars`}
                      >
                        {'★'.repeat(review.rating)}
                      </span>
                    </header>
                    <p>
                      {review.body ||
                        'A thoughtful addition to the collection.'}
                    </p>
                  </article>
                );
              })
            ) : (
              <div className="review-card empty-review">
                No reviews yet. Be the first to share your thoughts.
              </div>
            )}
          </div>
        </section>
      </div>

      {open && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setOpen(false)
          }
        >
          <form onSubmit={handleSubmit} className="review-form">
            <div>
              <h2>Your review</h2>
              <p>{book.title}</p>
            </div>
            <fieldset>
              <legend>Rating (required)</legend>
              <div
                className="star-picker"
                onMouseLeave={() => setHoveredRating(0)}
                style={{ display: 'flex', gap: '8px', alignItems: 'center' }}
              >
                {[1, 2, 3, 4, 5].map((star) => {
                  const isActive = star <= activeStars;
                  return (
                    <button
                      type="button"
                      key={star}
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoveredRating(star)}
                      aria-label={`${star} out of 5 stars`}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        padding: 2,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transform: isActive ? 'scale(1.1)' : 'scale(1)',
                        transition: 'transform 0.15s ease',
                      }}
                    >
                      <svg
                        width="38"
                        height="38"
                        viewBox="0 0 24 24"
                        fill={isActive ? '#eebd60' : 'none'}
                        stroke={isActive ? '#eebd60' : '#3d46a5'}
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                      </svg>
                    </button>
                  );
                })}
              </div>
              <span>
                {rating > 0
                  ? `${rating} out of 5 stars selected`
                  : 'Choose 1 to 5 stars'}
              </span>
            </fieldset>
            <label>
              Written review (optional)
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="What stood out to you about this book?"
              />
            </label>
            {error && <p className="modal-message error">{error}</p>}
            <div className="review-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="primary-button">
                Save review
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}