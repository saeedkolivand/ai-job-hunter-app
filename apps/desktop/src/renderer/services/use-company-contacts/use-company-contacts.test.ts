import { describe, expect, it, vi } from 'vitest';
import { act, waitFor } from '@testing-library/react';

import { createMockClient, renderHookWithClient } from '@/test-support';

import { keys } from '../query-client';
import {
  useCreateSavedCompany,
  useDeleteCompanyContact,
  useDeleteSavedCompany,
  useSaveCompanyContact,
  useSavedCompanies,
  useUpdateContactNotes,
} from './use-company-contacts';

function setup<T>(hook: () => T, overrides: Record<string, (...a: never[]) => unknown>) {
  const rendered = renderHookWithClient(hook, { client: createMockClient(overrides) });
  const invalidate = vi.spyOn(rendered.queryClient, 'invalidateQueries');
  return { ...rendered, invalidate };
}

describe('company contacts service hooks', () => {
  it('useSavedCompanies loads through companyContacts.list', async () => {
    const list = vi.fn().mockResolvedValue([{ company: { id: 1 }, contacts: [] }]);
    const { result } = setup(() => useSavedCompanies(), { 'companyContacts.list': list });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('save forwards company + contact and invalidates the list key', async () => {
    const save = vi.fn().mockResolvedValue({ id: 1 });
    const { result, invalidate } = setup(() => useSaveCompanyContact(), {
      'companyContacts.save': save,
    });
    const company = { name: 'Acme' };
    const contact = { source: 'osm' as const, email: 'a@b.co' };
    await act(() => result.current.mutateAsync({ company, contact }));
    expect(save).toHaveBeenCalledWith(company, contact);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: keys.companyContacts.list });
  });

  it('createCompany resolves to the id and refreshes the list and the overview', async () => {
    const createCompany = vi.fn().mockResolvedValue(9);
    const { result, invalidate } = setup(() => useCreateSavedCompany(), {
      'companyContacts.createCompany': createCompany,
    });
    let id = 0;
    await act(async () => {
      id = await result.current.mutateAsync({ name: 'Acme', website: 'https://acme.example' });
    });
    expect(id).toBe(9);
    expect(createCompany).toHaveBeenCalledWith('Acme', 'https://acme.example');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: keys.companyContacts.list });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: keys.companyOverview.all });
  });

  it('deleteContact / deleteCompany / updateNotes call the right command and invalidate', async () => {
    const deleteContact = vi.fn().mockResolvedValue(undefined);
    const deleteCompany = vi.fn().mockResolvedValue(undefined);
    const updateNotes = vi.fn().mockResolvedValue(undefined);
    const overrides = {
      'companyContacts.deleteContact': deleteContact,
      'companyContacts.deleteCompany': deleteCompany,
      'companyContacts.updateNotes': updateNotes,
    };

    const a = setup(() => useDeleteCompanyContact(), overrides);
    await act(() => a.result.current.mutateAsync(3));
    expect(deleteContact).toHaveBeenCalledWith(3);
    expect(deleteCompany).not.toHaveBeenCalled();
    expect(a.invalidate).toHaveBeenCalledWith({ queryKey: keys.companyContacts.list });

    const b = setup(() => useDeleteSavedCompany(), overrides);
    await act(() => b.result.current.mutateAsync(9));
    expect(deleteCompany).toHaveBeenCalledWith(9);
    expect(b.invalidate).toHaveBeenCalledWith({ queryKey: keys.companyContacts.list });

    const c = setup(() => useUpdateContactNotes(), overrides);
    await act(() => c.result.current.mutateAsync({ contactId: 4, notes: 'hi' }));
    expect(updateNotes).toHaveBeenCalledWith(4, 'hi');
    expect(c.invalidate).toHaveBeenCalledWith({ queryKey: keys.companyContacts.list });
  });

  it('does not invalidate when the command fails', async () => {
    const save = vi.fn().mockRejectedValue(new Error('db'));
    const { result, invalidate } = setup(() => useSaveCompanyContact(), {
      'companyContacts.save': save,
    });
    await act(async () => {
      await result.current
        .mutateAsync({ company: { name: 'A' }, contact: { source: 'osm' } })
        .catch(() => {});
    });
    expect(invalidate).not.toHaveBeenCalled();
  });
});
