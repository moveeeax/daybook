import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Mail } from 'lucide-react';

import { Badge, SettingsSection } from '@/platform/components/Settings';
import { Button } from '@/platform/components/ui/button';
import { Card } from '@/platform/components/ui/card';
import { useMe } from '@/core/users/hooks/useMe';
import { userCan } from '@/core/users/lib/permissions';
import { useModules } from '@/platform/lib/module';

/** "DU" for "Demo User", the first letter of the address without a name. */
const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');

function Row({
  icon,
  title,
  value,
  to,
  action,
}: {
  icon: ReactNode;
  title: string;
  value: string;
  to: string;
  action: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-4 p-5">
      <span className="hidden rounded-md bg-muted p-2 text-muted-foreground sm:block">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">{title}</div>
        <div className="break-words text-sm text-muted-foreground">{value}</div>
      </div>
      <Button variant="outline" size="sm" asChild>
        <Link to={to} aria-label={action}>
          Change
        </Link>
      </Button>
    </div>
  );
}

export function ProfilePage() {
  const user = useMe().data ?? null;
  const modules = useModules();
  const services = modules.flatMap(({ name, connectedService: c }) =>
    c && userCan(user, c.requirePermission) ? [{ name, Row: c.Row }] : [],
  );
  if (!user) return null;
  const name = user.full_name || user.email;
  return (
    <div className="container mx-auto space-y-6 py-8">
      <h1 className="text-3xl font-bold">Account</h1>

      <Card className="flex flex-wrap items-center gap-5 p-6">
        <div
          aria-hidden
          className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-semibold text-primary-foreground"
        >
          {initials(name)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="break-words text-xl font-semibold">{name}</div>
          <div className="break-words text-sm text-muted-foreground">{user.email}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge>{user.role?.name ?? user.role_id}</Badge>
          <Badge tone={user.confirmed ? 'good' : 'warning'}>
            {user.confirmed ? 'Email confirmed' : 'Email not confirmed'}
          </Badge>
        </div>
      </Card>

      <SettingsSection title="Sign-in" description="How you get into Daybook.">
        <Row
          icon={<Mail className="size-4" />}
          title="Email"
          value={user.email}
          to="/account/change-email"
          action="Change email"
        />
        <Row
          icon={<KeyRound className="size-4" />}
          title="Password"
          value="••••••••••"
          to="/account/change-password"
          action="Change password"
        />
      </SettingsSection>

      {services.length > 0 && (
        <SettingsSection
          title="Connected services"
          description="Where Daybook takes your data from."
        >
          {services.map(({ name, Row }) => (
            <Row key={name} />
          ))}
        </SettingsSection>
      )}
    </div>
  );
}
