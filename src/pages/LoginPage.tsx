import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import LibraryClient, {
  type LibraryBook,
  type OptionItem,
} from '../components/LibraryClient';

export default function LibraryPage() {
  const navigate = useNavigate();
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [authors, setAuthors] = useState<OptionItem[]>([]);
  const [categories, setCategories] = useState<OptionItem[]>([]);
  const [favorites, setFavorites] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('favoriteBooks') || '[]');
    } catch {
      return [];
    }
  });
  const [covers, setCovers] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem('bookCovers') || '{}');
    } catch {
      return {};
    }
  });
  const [user, setUser] = useState<{
    name: string;
    username: string;
    avatar?: string | null;
  }>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('user') || 'null');
      const displayName = saved?.name || 'Reader';
      return {
        name: displayName,
        username:
          saved?.username ||
          displayName.toLowerCase().replace(/[^a-z0-9]/g, ''),
        avatar: saved?.avatar || null,
      };
    } catch {
      return { name: 'Reader', username: 'reader', avatar: null };
    }
  });
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [booksRes, authorsRes, categoriesRes] = await Promise.all([
        api.get('/books'),
        api.get('/authors'),
        api.get('/categories'),
      ]);

      const authorList: OptionItem[] = Array.isArray(authorsRes.data)
        ? authorsRes.data
        : [];
      const categoryList: OptionItem[] = Array.isArray(categoriesRes.data)
        ? categoriesRes.data
        : [];
      const rawBooks = Array.isArray(booksRes.data) ? booksRes.data : [];

      setAuthors(authorList);
      setCategories(categoryList);

      const authorMap = new Map(authorList.map((a) => [a.id, a.name]));
      const categoryMap = new Map(categoryList.map((c) => [c.id, c.name]));

      const mapped: LibraryBook[] = rawBooks.map((b: any) => ({
        id: b.id,
        title: b.title,
        isbn: b.isbn,
        totalCopies: b.totalCopies ?? 1,
        availableCopies: b.availableCopies ?? 1,
        authorId: b.authorId,
        author: b.author?.name || authorMap.get(b.authorId) || 'Unknown Author',
        categoryId: b.categoryId,
        category:
          b.category?.name || categoryMap.get(b.categoryId) || 'General',
        image: null,
      }));

      setBooks(mapped);
    } catch (err: any) {
      if (err?.response?.status === 401) {
        navigate('/login');
      }
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      navigate('/login');
      return;
    }

    api
      .get('/auth/me')
      .then((res) => {
        if (res.data?.name) {
          setUser((prev) => ({
            ...prev,
            name: res.data.name,
            username:
              prev.username ||
              res.data.name.toLowerCase().replace(/[^a-z0-9]/g, ''),
          }));
        }
      })
      .catch(() => {});

    loadData();
  }, [loadData, navigate]);

  function handleToggleFavorite(bookId: number) {
    setFavorites((prev) => {
      const next = prev.includes(bookId)
        ? prev.filter((id) => id !== bookId)
        : [...prev, bookId];
      localStorage.setItem('favoriteBooks', JSON.stringify(next));
      return next;
    });
  }

  function handleSaveCover(bookId: number, dataUrl: string) {
    setCovers((prev) => {
      const next = { ...prev, [String(bookId)]: dataUrl };
      localStorage.setItem('bookCovers', JSON.stringify(next));
      return next;
    });
  }

  function handleUpdateUser(next: {
    name: string;
    username: string;
    avatar?: string | null;
  }) {
    setUser(next);
    try {
      const saved = JSON.parse(localStorage.getItem('user') || '{}');
      localStorage.setItem('user', JSON.stringify({ ...saved, ...next }));
    } catch {}
  }

  if (loading) {
    return (
      <main className="library-page">
        <p style={{ padding: '3rem' }}>Loading your shelf...</p>
      </main>
    );
  }

  const decoratedBooks = books.map((book) => ({
    ...book,
    favorite: favorites.includes(book.id),
    image: covers[String(book.id)] || null,
  }));

  return (
    <LibraryClient
      books={decoratedBooks}
      authors={authors}
      categories={categories}
      user={user}
      onRefresh={loadData}
      onToggleFavorite={handleToggleFavorite}
      onSaveCover={handleSaveCover}
      onUpdateUser={handleUpdateUser}
    />
  );
}