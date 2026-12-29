import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button } from '@/components/ui/Button';
import { StatCard } from '@/components/ui/StatCard';
import { Table } from '@/components/ui/Table';

describe('UI kit', () => {
  it('renders a Button with label and variant', () => {
    const { container } = render(
      <Button variant="danger" size="sm">Delete</Button>,
    );
    const button = container.querySelector('button')!;
    expect(button.tagName).toBe('BUTTON');
    expect(button.className).toContain('bg-red-600');
    expect(button.className).toContain('h-9');
    expect(button.disabled).toBe(false);
  });

  it('shows loading spinner when isLoading', () => {
    const { container } = render(<Button isLoading>Saving</Button>);
    const button = container.querySelector('button')!;
    expect(button.disabled).toBe(true);
    expect(container.querySelector('[data-testid="loading-spinner"]')).not.toBeNull();
  });

  it('renders StatCard title, value, and tone', () => {
    render(<StatCard title="Stock" value={12} tone="warning" />);
    expect(screen.getByText('Stock').textContent).toBe('Stock');
    expect(screen.getByText('12').textContent).toBe('12');
    const card = screen.getByText('Stock').closest('.bg-amber-50');
    expect(card).not.toBeNull();
    expect(card!.className).toContain('bg-amber-50');
  });

  it('renders Table rows and empty state', () => {
    const columns = [
      { key: 'name', header: 'Name' },
      { key: 'sku', header: 'SKU' },
    ];
    const data = [{ name: 'Fabric', sku: 'F-1' }, { name: 'Thread', sku: 'T-2' }];
    render(<Table columns={columns} data={data} />);
    expect(screen.getByText('Fabric').textContent).toBe('Fabric');
    expect(screen.getByText('T-2').textContent).toBe('T-2');
    expect(screen.getByText('Name').textContent).toBe('Name');

    render(<Table columns={columns} data={[]} emptyMessage="No records found." />);
    expect(screen.getByText('No records found.').textContent).toBe('No records found.');
  });
});
