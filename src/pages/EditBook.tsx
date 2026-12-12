import { useParams } from 'react-router-dom'
import BookForm from '../components/book/BookForm'
import NotInCatalog from '../components/NotInCatalog'
import { useLibrary } from '../state/LibraryContext'

export default function EditBook() {
  const { id } = useParams()
  const { books } = useLibrary()
  const book = books.find((b) => b.id === id)
  if (!book) return <NotInCatalog />
  return <BookForm key={book.id} existing={book} />
}
