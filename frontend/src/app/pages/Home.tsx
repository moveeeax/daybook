import { Link } from 'react-router-dom';

import { Button } from '@/platform/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/platform/components/ui/card';
import { useRegistrationOpen } from '@/platform/lib/module';
import { useMe } from '@/core/users/hooks/useMe';

export function HomePage() {
  const user = useMe().data ?? null;
  const registrationOpen = useRegistrationOpen();
  return (
    <div className="container mx-auto py-8 max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {user ? `Welcome back, ${user.full_name || user.email}` : 'Welcome'}
          </CardTitle>
          <CardDescription>
            {user
              ? 'You are logged in.'
              : registrationOpen
                ? 'Log in or register to access the rest of the app.'
                : 'Log in to access the rest of the app.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2">
          {user ? (
            <Button asChild>
              <Link to="/account">My account</Link>
            </Button>
          ) : (
            <>
              <Button asChild>
                <Link to="/login">Log in</Link>
              </Button>
              {registrationOpen && (
                <Button asChild variant="outline">
                  <Link to="/register">Register</Link>
                </Button>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
