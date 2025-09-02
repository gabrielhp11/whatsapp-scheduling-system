'use client';

import { useState } from 'react';
import Link from 'next/link';
import { PlusIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import AuthenticatedLayout from '../../components/layout/AuthenticatedLayout';
import { useEmpresas, useDeleteEmpresa } from '../../lib/hooks/useApi';
import { useNotifications } from '../../lib/hooks/useNotifications';
import Button from '../../components/ui/Button';
import Table, { TableColumn } from '../../components/ui/Table';
import Modal from '../../components/ui/Modal';
import { Empresa } from '../../lib/types';

export default function EmpresasPage() {
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [empresaToDelete, setEmpresaToDelete] = useState<Empresa | null>(null);
  
  const { data: empresas, loading, execute: refetch } = useEmpresas();
  const { remove: deleteEmpresa, loading: deleting } = useDeleteEmpresa();
  const { addNotification } = useNotifications();

  const handleDelete = async () => {
    if (!empresaToDelete) return;

    try {
      await deleteEmpresa(empresaToDelete.id);
      addNotification({
        type: 'success',
        title: 'Empresa excluída',
        message: `${empresaToDelete.nome} foi excluída com sucesso.`,
      });
      setDeleteModalOpen(false);
      setEmpresaToDelete(null);
      refetch();
    } catch (error) {
      addNotification({
        type: 'error',
        title: 'Erro ao excluir',
        message: 'Não foi possível excluir a empresa.',
      });
    }
  };

  const openDeleteModal = (empresa: Empresa) => {
    setEmpresaToDelete(empresa);
    setDeleteModalOpen(true);
  };

  const columns: TableColumn<Empresa>[] = [
    {
      key: 'nome',
      label: 'Nome',
      render: (value, row) => (
        <div>
          <div className="font-medium text-gray-900">{value}</div>
          <div className="text-sm text-gray-500">{row.whatsapp_number}</div>
        </div>
      ),
    },
    {
      key: 'timezone',
      label: 'Fuso Horário',
    },
    {
      key: 'auto_confirm',
      label: 'Confirmação Automática',
      render: (value) => (
        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
          value ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
        }`}>
          {value ? 'Sim' : 'Não'}
        </span>
      ),
    },
    {
      key: 'reminder_hours',
      label: 'Lembrete (h)',
    },
    {
      key: 'created_at',
      label: 'Criada em',
      render: (value) => new Date(value).toLocaleDateString('pt-BR'),
    },
    {
      key: 'actions',
      label: 'Ações',
      render: (_, row) => (
        <div className="flex space-x-2">
          <Link href={`/empresas/${row.id}/editar`}>
            <Button variant="ghost" size="sm">
              <PencilIcon className="h-4 w-4" />
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openDeleteModal(row)}
          >
            <TrashIcon className="h-4 w-4 text-red-600" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AuthenticatedLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Empresas</h1>
            <p className="mt-2 text-sm text-gray-700">
              Gerencie as empresas cadastradas no sistema
            </p>
          </div>
          <Link href="/empresas/novo">
            <Button leftIcon={<PlusIcon className="h-4 w-4" />}>
              Nova Empresa
            </Button>
          </Link>
        </div>

        {/* Table */}
        <Table
          columns={columns}
          data={empresas || []}
          loading={loading}
          emptyMessage="Nenhuma empresa cadastrada"
        />

        {/* Delete Modal */}
        <Modal
          isOpen={deleteModalOpen}
          onClose={() => setDeleteModalOpen(false)}
          title="Confirmar Exclusão"
        >
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Tem certeza que deseja excluir a empresa{' '}
              <span className="font-medium">{empresaToDelete?.nome}</span>?
              Esta ação não pode ser desfeita.
            </p>
            <div className="flex justify-end space-x-3">
              <Button
                variant="outline"
                onClick={() => setDeleteModalOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                variant="danger"
                loading={deleting}
                onClick={handleDelete}
              >
                Excluir
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </AuthenticatedLayout>
  );
}