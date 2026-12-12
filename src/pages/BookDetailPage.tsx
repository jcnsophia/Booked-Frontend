import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import ReviewClient, { type BookReview } from '../components/ReviewClient';

export default function BookDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [book, setBook] = useState<{
    id: number;
    title: string;
    author: string;
    category?: string;
    isbn?: string;
    availableCopies?: number;
    totalCopies?: number;
    image: string | null;
  } | null>(null);
  const [reviews, setReviews] = useState<BookReview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    const storageKey = `bookReviews:${id}`;
    try {
      setReviews(JSON.parse(localStorage.getItem(storageKey) || '[]'));
    } catch {
      setReviews([]);
    }

    async function fetchBook() {
      try {
        const [bookRes, authorsRes, categoriesRes] = await Promise.all([
          api.get(`/books/${id}`),
          api.get('/authors'),
          api.get('/categories'),
        ]);

        const b = bookRes.data;
        const authors = Array.isArray(authorsRes.data) ? authorsRes.data : [];
        const categories = Array.isArray(categoriesRes.data) ? categoriesRes.data : [];

        const authorName =
          b.author?.name ||
          authors.find((a: any) => a.id === b.authorId)?.name ||
          'Unknown Author';
        const categoryName =
          b.category?.name ||
          categories.find((c: any) => c.id === b.categoryId)?.name ||
          'General';

        let savedCover: string | null = null;
        try {
          const allCovers = JSON.parse(localStorage.getItem('bookCovers') || '{}');
          savedCover = allCovers[String(b.id)] || null;
        } catch {}

        setBook({
          id: b.id,
          title: b.title,
          author: authorName,
          category: categoryName,
          isbn: b.isbn,
          availableCopies: b.availableCopies,
          totalCopies: b.totalCopies,
          image: savedCover,
        });
      } catch (err: any) {
        if (err?.response?.status === 401) {
          navigate('/login');
        } else {
          navigate('/library');
        }
      } finally {
        setLoading(false);
      }
    }

    fetchBook();
  }, [id, navigate]);

  function handleAddReview({ rating, body }: { rating: number; body: string }) {
    if (!id) return;
    let reviewerName = 'Reader';
    try {
      const saved = JSON.parse(localStorage.getItem('user') || 'null');
      if (saved?.name) reviewerName = saved.name;
    } catch {}

    const dateLabel = new Intl.DateTimeFormat('en', {
      month: 'long',
      year: 'numeric',
    }).format(new Date());

    const nextReview: BookReview = {
      id: String(Date.now()),
      headline: reviewerName,
      body: body || null,
      rating,
      date: dateLabel,
    };

    const updated = [nextReview, ...reviews];
    setReviews(updated);
    localStorage.setItem(`bookReviews:${id}`, JSON.stringify(updated));
  }

  if (loading || !book) {
    return (
      <main className="review-page">
        <p style={{ padding: '3rem' }}>Loading book details...</p>
      </main>
    );
  }

  return (
    <ReviewClient
      book={book}
      reviews={reviews}
      onAddReview={handleAddReview}
    />
  );
}