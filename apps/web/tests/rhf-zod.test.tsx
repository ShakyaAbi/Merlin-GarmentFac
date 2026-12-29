import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email'),
  qty: z.coerce.number().positive('Quantity must be positive'),
});

function TestForm({ onSubmit }: { onSubmit: (values: unknown) => void }) {
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', qty: 0 },
  });
  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <input {...form.register('name')} />
      <span data-testid="error-name">{form.formState.errors.name?.message}</span>
      <input {...form.register('email')} />
      <span data-testid="error-email">{form.formState.errors.email?.message}</span>
      <input {...form.register('qty')} />
      <span data-testid="error-qty">{form.formState.errors.qty?.message}</span>
      <button type="submit">Submit</button>
    </form>
  );
}

describe('React Hook Form + Zod', () => {
  it('shows zod validation errors on submit', async () => {
    render(<TestForm onSubmit={() => {}} />);
    fireEvent.submit(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() =>
      expect(screen.getByTestId('error-name').textContent).toBe(
        'Name is required',
      ),
    );
    expect(screen.getByTestId('error-email').textContent).toBe('Invalid email');
    expect(screen.getByTestId('error-qty').textContent).toBe(
      'Quantity must be positive',
    );
  });

  it('accepts valid coerced input and submits typed values', async () => {
    let submitted: unknown;
    render(<TestForm onSubmit={(values) => { submitted = values; }} />);
    const boxes = screen.getAllByRole('textbox');
    fireEvent.input(boxes[0], { target: { value: 'Widget' } });
    fireEvent.input(boxes[1], { target: { value: 'a@b.com' } });
    fireEvent.input(boxes[2], { target: { value: '5' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(submitted).toEqual({ name: 'Widget', email: 'a@b.com', qty: 5 }));
  });
});
