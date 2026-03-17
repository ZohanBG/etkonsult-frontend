import { Button } from '@/components/ui/button';
import { FileQuestion, Home } from 'lucide-react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-8">
      <div className="mb-6 rounded-full bg-blue-100 p-4">
        <FileQuestion className="h-12 w-12 text-blue-600" />
      </div>
      <h1 className="mb-2 text-2xl font-bold text-gray-900">Страницата не е намерена</h1>
      <p className="mb-6 max-w-md text-center text-gray-600">
        Страницата, която търсите, не съществува или е била преместена.
      </p>
      <Link href="/">
        <Button>
          <Home className="mr-2 h-4 w-4" />
          Към началната страница
        </Button>
      </Link>
    </div>
  );
}
