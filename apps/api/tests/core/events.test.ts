import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { eventBus } from '../../src/core/events';

describe('EventBus', () => {
  beforeEach(() => {
    eventBus.removeAllListeners();
  });

  afterEach(() => {
    eventBus.removeAllListeners();
  });

  it('publishes events to registered listeners', async () => {
    const received: string[] = [];
    eventBus.on('stock:low', (payload: { materialId: string; qty: number }) => {
      received.push(payload.materialId);
    });

    await eventBus.emit('stock:low', { materialId: 'mat-1', qty: 5 });
    await eventBus.emit('stock:low', { materialId: 'mat-2', qty: 3 });

    expect(received).toEqual(['mat-1', 'mat-2']);
  });

  it('does not deliver events to listeners for unrelated events', async () => {
    const received: string[] = [];
    eventBus.on('stock:low', (payload: { materialId: string }) => {
      received.push(payload.materialId);
    });

    await eventBus.emit('invoice:paid', { invoiceId: 'inv-1' });
    expect(received).toEqual([]);
  });

  it('supports multiple listeners for the same event', async () => {
    const results: string[] = [];
    eventBus.on('order:completed', () => { results.push('listener-a'); });
    eventBus.on('order:completed', () => { results.push('listener-b'); });

    await eventBus.emit('order:completed', { orderId: 'ord-1' });
    expect(results.sort()).toEqual(['listener-a', 'listener-b']);
  });

  it('off removes a listener', async () => {
    const received: string[] = [];
    const listener = (payload: { id: string }) => { received.push(payload.id); };
    eventBus.on('test:event', listener);
    eventBus.off('test:event', listener);

    await eventBus.emit('test:event', { id: 'x' });
    expect(received).toEqual([]);
  });

  it('listenerCount returns correct count', () => {
    eventBus.on('test:event', () => {});
    eventBus.on('test:event', () => {});
    eventBus.on('other:event', () => {});
    expect(eventBus.listenerCount('test:event')).toBe(2);
    expect(eventBus.listenerCount('other:event')).toBe(1);
    expect(eventBus.listenerCount('missing:event')).toBe(0);
  });
});
