'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CalendarIcon,
  BuildingOfficeIcon,
  UsersIcon,
  WrenchScrewdriverIcon,
  UserGroupIcon,
  ClockIcon,
  DocumentTextIcon,
  ChatBubbleLeftRightIcon,
  PlusIcon,
} from '@heroicons/react/24/outline';
import AuthenticatedLayout from '../../components/layout/AuthenticatedLayout';
import { useTodayAgendamentos, useEmpresas, useProfissionais, useServicos, useClientes, useWaitlist } from '../../lib/hooks/useApi';
import { useNotifications } from '../../lib/hooks/useNotifications';
import Button from '../../components/ui/Button';
import Table, { TableColumn } from '../../components/ui/Table';

export default function DashboardPage() {
  const { addNotification } = useNotifications();
  const { data: todayAgendamentos, loading: loadingAgendamentos } = useTodayAgendamentos();
  const { data: empresas, loading: loadingEmpresas } = useEmpresas();
  const { data: profissionais, loading: loadingProfissionais } = useProfissionais();
  const { data: servicos, loading: loadingServicos } = useServicos();
  const { data: clientes, loading: loadingClientes } = useClientes();
  const { data: waitlist, loading: loadingWaitlist } = useWaitlist();

  const stats = [
    {
      name: 'Agendamentos Hoje',
      value: todayAgendamentos?.length || 0,
      icon: CalendarIcon,
      color: 'bg-blue-500',
      href: '/agendamentos',
    },
    {
      name: 'Empresas',
      value: empresas?.length || 0,
      icon: BuildingOfficeIcon,
      color: 'bg-green-500',
      href: '/empresas',
    },
    {
      name: 'Profissionais',
      value: profissionais?.length || 0,
      icon: UsersIcon,
      color: 'bg-purple-500',
      href: '/profissionais',
    },
    {
      name: 'Serviços',
      value: servicos?.length || 0,
      icon: WrenchScrewdriverIcon,
      color: 'bg-orange-500',
      href: '/servicos',
    },
    {
      name: 'Clientes',
      value: clientes?.length || 0,
      icon: UserGroupIcon,
      color: 'bg-indigo-500',
      href: '/clientes',
    },
    {
      name: 'Lista de Espera',
      value: waitlist?.length || 0,
      icon: ClockIcon,
      color: 'bg-yellow-500',
      href: '/waitlist',
    },
  ];

  const quickActions = [
    {
      name: 'Nova Empresa',
      href: '/empresas/novo',
      icon: BuildingOfficeIcon,
      color: 'text-green-600 bg-green-100',
    },
    {
      name: 'Novo Profissional',
      href: '/profissionais/novo',
      icon: UsersIcon,
      color: 'text-purple-600 bg-purple-100',
    },
    {
      name: 'Novo Serviço',
      href: '/servicos/novo',
      icon: WrenchScrewdriverIcon,
      color: 'text-orange-600 bg-orange-100',
    },
    {
      name: 'Novo Cliente',
      href: '/clientes/novo',
      icon: UserGroupIcon,
      color: 'text-indigo-600 bg-indigo-100',
    },
    {
      name: 'Novo Agendamento',
      href: '/agendamentos/novo',
      icon: CalendarIcon,
      color: 'text-blue-600 bg-blue-100',
    },
    {
      name: 'Ver Logs',
      href: '/logs',
      icon: DocumentTextIcon,
      color: 'text-gray-600 bg-gray-100',
    },
  ];

  const appointmentColumns: TableColumn[] = [
    {
      key: 'cliente_nome',
      label: 'Cliente',
    },
    {
      key: 'servico_nome',
      label: 'Serviço',
    },
    {
      key: 'profissional_nome',
      label: 'Profissional',
    },
    {
      key: 'start_iso',
      label: 'Horário',
      render: (value) => new Date(value).toLocaleTimeString('pt-BR', { 
        hour: '2-digit', 
        minute: '2-digit' 
      }),
    },
    {
      key: 'status',
      label: 'Status',
      render: (value) => (
        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
          value === 'confirmado' 
            ? 'bg-green-100 text-green-800'
            : value === 'pendente'
            ? 'bg-yellow-100 text-yellow-800'
            : 'bg-red-100 text-red-800'
        }`}>
          {value}
        </span>
      ),
    },
  ];

  return (
    <AuthenticatedLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="mt-2 text-sm text-gray-700">
            Visão geral do sistema de agendamento WhatsApp
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {stats.map((stat) => (
            <Link
              key={stat.name}
              href={stat.href}
              className="bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition-shadow"
            >
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className={`h-8 w-8 ${stat.color} rounded-md flex items-center justify-center`}>
                      <stat.icon className="h-5 w-5 text-white" />
                    </div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        {stat.name}
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {stat.value}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Ações Rápidas</h3>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {quickActions.map((action) => (
                <Link
                  key={action.name}
                  href={action.href}
                  className="relative group bg-white p-6 focus-within:ring-2 focus-within:ring-inset focus-within:ring-blue-500 rounded-lg border border-gray-200 hover:border-gray-300 transition-colors"
                >
                  <div>
                    <span className={`rounded-lg inline-flex p-3 ${action.color}`}>
                      <action.icon className="h-6 w-6" />
                    </span>
                  </div>
                  <div className="mt-4">
                    <h3 className="text-lg font-medium text-gray-900">
                      {action.name}
                    </h3>
                  </div>
                  <span
                    className="pointer-events-none absolute top-6 right-6 text-gray-300 group-hover:text-gray-400"
                    aria-hidden="true"
                  >
                    <PlusIcon className="h-6 w-6" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Today's Appointments */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900">
                Agendamentos de Hoje
              </h3>
              <Link href="/agendamentos">
                <Button variant="outline" size="sm">
                  Ver Todos
                </Button>
              </Link>
            </div>
          </div>
          <div className="p-6">
            <Table
              columns={appointmentColumns}
              data={todayAgendamentos || []}
              loading={loadingAgendamentos}
              emptyMessage="Nenhum agendamento para hoje"
            />
          </div>
        </div>

        {/* System Status */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Status do Sistema</h3>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="h-8 w-8 bg-green-500 rounded-md flex items-center justify-center">
                    <ChatBubbleLeftRightIcon className="h-5 w-5 text-white" />
                  </div>
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium text-gray-900">WhatsApp</p>
                  <p className="text-sm text-green-600">Conectado</p>
                </div>
              </div>
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="h-8 w-8 bg-green-500 rounded-md flex items-center justify-center">
                    <DocumentTextIcon className="h-5 w-5 text-white" />
                  </div>
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium text-gray-900">Banco de Dados</p>
                  <p className="text-sm text-green-600">Online</p>
                </div>
              </div>
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="h-8 w-8 bg-yellow-500 rounded-md flex items-center justify-center">
                    <ClockIcon className="h-5 w-5 text-white" />
                  </div>
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium text-gray-900">IA</p>
                  <p className="text-sm text-yellow-600">Modo Desenvolvimento</p>
                </div>
              </div>
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="h-8 w-8 bg-green-500 rounded-md flex items-center justify-center">
                    <UsersIcon className="h-5 w-5 text-white" />
                  </div>
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium text-gray-900">API</p>
                  <p className="text-sm text-green-600">Funcionando</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AuthenticatedLayout>
  );
}

