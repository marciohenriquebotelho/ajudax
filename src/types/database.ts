export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  administracao: {
    Tables: {
      cliente_produtos: {
        Row: {
          cliente_id: number
          contratado_em: string
          empresa_id: number
          produto_id: number
        }
        Insert: {
          cliente_id: number
          contratado_em?: string
          empresa_id: number
          produto_id: number
        }
        Update: {
          cliente_id?: number
          contratado_em?: string
          empresa_id?: number
          produto_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "cliente_produtos_empresa_id_cliente_id_fkey"
            columns: ["empresa_id", "cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["empresa_id", "id"]
          },
          {
            foreignKeyName: "cliente_produtos_empresa_id_produto_id_fkey"
            columns: ["empresa_id", "produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["empresa_id", "id"]
          },
        ]
      }
      clientes: {
        Row: {
          ativo: boolean
          criado_em: string
          documento: string | null
          email: string | null
          empresa_id: number
          id: number
          nome: string
          telefone: string | null
        }
        Insert: {
          ativo?: boolean
          criado_em?: string
          documento?: string | null
          email?: string | null
          empresa_id: number
          id?: never
          nome: string
          telefone?: string | null
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          documento?: string | null
          email?: string | null
          empresa_id?: number
          id?: never
          nome?: string
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clientes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      empresas: {
        Row: {
          ativo: boolean
          criado_em: string
          fuso_horario: string
          id: number
          nome: string
          proximo_protocolo: number
          slug: string
        }
        Insert: {
          ativo?: boolean
          criado_em?: string
          fuso_horario?: string
          id?: never
          nome: string
          proximo_protocolo?: number
          slug: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          fuso_horario?: string
          id?: never
          nome?: string
          proximo_protocolo?: number
          slug?: string
        }
        Relationships: []
      }
      feriados: {
        Row: {
          data: string
          descricao: string
          empresa_id: number
          id: number
        }
        Insert: {
          data: string
          descricao: string
          empresa_id: number
          id?: never
        }
        Update: {
          data?: string
          descricao?: string
          empresa_id?: number
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: "feriados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      horarios_atendimento: {
        Row: {
          dia_semana: number
          empresa_id: number
          fim: string
          id: number
          inicio: string
        }
        Insert: {
          dia_semana: number
          empresa_id: number
          fim: string
          id?: never
          inicio: string
        }
        Update: {
          dia_semana?: number
          empresa_id?: number
          fim?: string
          id?: never
          inicio?: string
        }
        Relationships: [
          {
            foreignKeyName: "horarios_atendimento_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      parametros_acesso: {
        Row: {
          atualizado_em: string
          empresa_id: number
          senha_padrao_solicitante: string | null
        }
        Insert: {
          atualizado_em?: string
          empresa_id: number
          senha_padrao_solicitante?: string | null
        }
        Update: {
          atualizado_em?: string
          empresa_id?: number
          senha_padrao_solicitante?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "parametros_acesso_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: true
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      perfis: {
        Row: {
          codigo: string
          descricao: string
          nome: string
          ordem: number
        }
        Insert: {
          codigo: string
          descricao: string
          nome: string
          ordem: number
        }
        Update: {
          codigo?: string
          descricao?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      produtos: {
        Row: {
          ativo: boolean
          criado_em: string
          descricao: string | null
          empresa_id: number
          id: number
          nome: string
          setor_id: number | null
        }
        Insert: {
          ativo?: boolean
          criado_em?: string
          descricao?: string | null
          empresa_id: number
          id?: never
          nome: string
          setor_id?: number | null
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          descricao?: string | null
          empresa_id?: number
          id?: never
          nome?: string
          setor_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "produtos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_empresa_id_setor_id_fkey"
            columns: ["empresa_id", "setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["empresa_id", "id"]
          },
        ]
      }
      setores: {
        Row: {
          ativo: boolean
          criado_em: string
          empresa_id: number
          id: number
          nome: string
          setor_pai_id: number | null
        }
        Insert: {
          ativo?: boolean
          criado_em?: string
          empresa_id: number
          id?: never
          nome: string
          setor_pai_id?: number | null
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          empresa_id?: number
          id?: never
          nome?: string
          setor_pai_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "setores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "setores_empresa_id_setor_pai_id_fkey"
            columns: ["empresa_id", "setor_pai_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["empresa_id", "id"]
          },
        ]
      }
      solicitantes: {
        Row: {
          ativo: boolean
          cliente_id: number
          criado_em: string
          email: string
          empresa_id: number
          gerente: boolean
          id: number
          nome: string
          telefone: string | null
          user_id: string
        }
        Insert: {
          ativo?: boolean
          cliente_id: number
          criado_em?: string
          email: string
          empresa_id: number
          gerente?: boolean
          id?: never
          nome: string
          telefone?: string | null
          user_id: string
        }
        Update: {
          ativo?: boolean
          cliente_id?: number
          criado_em?: string
          email?: string
          empresa_id?: number
          gerente?: boolean
          id?: never
          nome?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitantes_empresa_id_cliente_id_fkey"
            columns: ["empresa_id", "cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["empresa_id", "id"]
          },
          {
            foreignKeyName: "solicitantes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      super_admins: {
        Row: {
          criado_em: string
          user_id: string
        }
        Insert: {
          criado_em?: string
          user_id: string
        }
        Update: {
          criado_em?: string
          user_id?: string
        }
        Relationships: []
      }
      usuario_setores: {
        Row: {
          empresa_id: number
          setor_id: number
          usuario_id: number
        }
        Insert: {
          empresa_id: number
          setor_id: number
          usuario_id: number
        }
        Update: {
          empresa_id?: number
          setor_id?: number
          usuario_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "usuario_setores_empresa_id_setor_id_fkey"
            columns: ["empresa_id", "setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["empresa_id", "id"]
          },
          {
            foreignKeyName: "usuario_setores_empresa_id_usuario_id_fkey"
            columns: ["empresa_id", "usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios_internos"
            referencedColumns: ["empresa_id", "id"]
          },
        ]
      }
      usuarios_internos: {
        Row: {
          ativo: boolean
          criado_em: string
          disponivel: boolean
          email: string
          empresa_id: number
          id: number
          nome: string
          perfil: string
          ultima_atribuicao_em: string | null
          user_id: string
        }
        Insert: {
          ativo?: boolean
          criado_em?: string
          disponivel?: boolean
          email: string
          empresa_id: number
          id?: never
          nome: string
          perfil?: string
          ultima_atribuicao_em?: string | null
          user_id: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          disponivel?: boolean
          email?: string
          empresa_id?: number
          id?: never
          nome?: string
          perfil?: string
          ultima_atribuicao_em?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "usuarios_internos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuarios_internos_perfil_fkey"
            columns: ["perfil"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["codigo"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      atualizar_empresa: {
        Args: {
          p_ativo: boolean
          p_empresa: number
          p_nome: string
          p_prefixo: string
        }
        Returns: undefined
      }
      atualizar_usuario_plataforma: {
        Args: {
          p_ativo: boolean
          p_nome: string
          p_perfil: string
          p_setores: number[]
          p_usuario: number
        }
        Returns: undefined
      }
      criar_empresa: {
        Args: { p_nome: string; p_prefixo?: string; p_slug: string }
        Returns: number
      }
      empresas_plataforma: {
        Args: never
        Returns: {
          administradores: number
          administradores_pendentes: number
          ativo: boolean
          criado_em: string
          id: number
          nome: string
          prefixo_protocolo: string
          slug: string
        }[]
      }
      meu_perfil: {
        Args: never
        Returns: {
          cliente_id: number
          cliente_nome: string
          disponivel: boolean
          email: string
          empresa_id: number
          empresa_nome: string
          gerente: boolean
          nome: string
          perfil: string
          tipo: string
          usuario_id: number
        }[]
      }
      setores_empresa_plataforma: {
        Args: { p_empresa: number }
        Returns: {
          ativo: boolean
          id: number
          nome: string
          setor_pai_id: number
        }[]
      }
      situacao_convites: {
        Args: never
        Returns: {
          convite_pendente: boolean
          user_id: string
        }[]
      }
      usuarios_empresa_plataforma: {
        Args: { p_empresa: number }
        Returns: {
          ativo: boolean
          convite_pendente: boolean
          email: string
          id: number
          nome: string
          perfil: string
          setores: number[]
          ultimo_acesso_em: string
          user_id: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  atendimento: {
    Tables: {
      anexos: {
        Row: {
          caminho: string
          chamado_id: number
          criado_em: string
          empresa_id: number
          enviado_por: string | null
          id: number
          interno: boolean
          mensagem_id: number | null
          nome_arquivo: string
          tamanho_bytes: number
          tipo_mime: string | null
        }
        Insert: {
          caminho: string
          chamado_id: number
          criado_em?: string
          empresa_id: number
          enviado_por?: string | null
          id?: never
          interno?: boolean
          mensagem_id?: number | null
          nome_arquivo: string
          tamanho_bytes: number
          tipo_mime?: string | null
        }
        Update: {
          caminho?: string
          chamado_id?: number
          criado_em?: string
          empresa_id?: number
          enviado_por?: string | null
          id?: never
          interno?: boolean
          mensagem_id?: number | null
          nome_arquivo?: string
          tamanho_bytes?: number
          tipo_mime?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "anexos_empresa_id_chamado_id_fkey"
            columns: ["empresa_id", "chamado_id"]
            isOneToOne: false
            referencedRelation: "chamados"
            referencedColumns: ["empresa_id", "id"]
          },
          {
            foreignKeyName: "anexos_empresa_id_mensagem_id_fkey"
            columns: ["empresa_id", "mensagem_id"]
            isOneToOne: false
            referencedRelation: "mensagens"
            referencedColumns: ["empresa_id", "id"]
          },
        ]
      }
      bases_tempo_sla: {
        Row: {
          codigo: string
          descricao: string
          nome: string
        }
        Insert: {
          codigo: string
          descricao: string
          nome: string
        }
        Update: {
          codigo?: string
          descricao?: string
          nome?: string
        }
        Relationships: []
      }
      canais_origem: {
        Row: {
          ativo: boolean
          empresa_id: number
          id: number
          nome: string
          ordem: number
          portal: boolean
        }
        Insert: {
          ativo?: boolean
          empresa_id: number
          id?: never
          nome: string
          ordem?: number
          portal?: boolean
        }
        Update: {
          ativo?: boolean
          empresa_id?: number
          id?: never
          nome?: string
          ordem?: number
          portal?: boolean
        }
        Relationships: []
      }
      categorias: {
        Row: {
          ativo: boolean
          criado_em: string
          empresa_id: number
          id: number
          nome: string
          ordem: number
          setor_id: number | null
        }
        Insert: {
          ativo?: boolean
          criado_em?: string
          empresa_id: number
          id?: never
          nome: string
          ordem?: number
          setor_id?: number | null
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          empresa_id?: number
          id?: never
          nome?: string
          ordem?: number
          setor_id?: number | null
        }
        Relationships: []
      }
      chamado_eventos: {
        Row: {
          autor_id: string | null
          chamado_id: number
          criado_em: string
          de: Json | null
          empresa_id: number
          id: number
          motivo: string | null
          para: Json | null
          tipo: string
        }
        Insert: {
          autor_id?: string | null
          chamado_id: number
          criado_em?: string
          de?: Json | null
          empresa_id: number
          id?: never
          motivo?: string | null
          para?: Json | null
          tipo: string
        }
        Update: {
          autor_id?: string | null
          chamado_id?: number
          criado_em?: string
          de?: Json | null
          empresa_id?: number
          id?: never
          motivo?: string | null
          para?: Json | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "chamado_eventos_empresa_id_chamado_id_fkey"
            columns: ["empresa_id", "chamado_id"]
            isOneToOne: false
            referencedRelation: "chamados"
            referencedColumns: ["empresa_id", "id"]
          },
          {
            foreignKeyName: "chamado_eventos_tipo_fkey"
            columns: ["tipo"]
            isOneToOne: false
            referencedRelation: "tipos_evento"
            referencedColumns: ["codigo"]
          },
        ]
      }
      chamado_responsaveis: {
        Row: {
          adicionado_em: string
          adicionado_por: string | null
          chamado_id: number
          empresa_id: number
          usuario_id: number
        }
        Insert: {
          adicionado_em?: string
          adicionado_por?: string | null
          chamado_id: number
          empresa_id: number
          usuario_id: number
        }
        Update: {
          adicionado_em?: string
          adicionado_por?: string | null
          chamado_id?: number
          empresa_id?: number
          usuario_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "chamado_responsaveis_empresa_id_chamado_id_fkey"
            columns: ["empresa_id", "chamado_id"]
            isOneToOne: false
            referencedRelation: "chamados"
            referencedColumns: ["empresa_id", "id"]
          },
        ]
      }
      chamados: {
        Row: {
          aberto_em: string
          aberto_por_id: number | null
          assunto: string
          atualizado_em: string
          avaliacao_comentario: string | null
          avaliacao_nota: number | null
          avaliado_em: string | null
          base_tempo_sla: string
          busca: unknown
          canal_id: number
          cancelado_em: string | null
          categoria_id: number
          chamado_relacionado_id: number | null
          cliente_id: number
          comportamento: string
          concluido_em: string | null
          descricao: string
          empresa_id: number
          id: number
          motivo_bloqueio_reabertura: string | null
          numero: string
          politica_sla_id: number
          prazo_primeira_resposta_min: number
          prazo_resolucao_min: number
          primeira_resposta_em: string | null
          prioridade_id: number
          produto_id: number
          protocolo: number
          reabertura_bloqueada: boolean
          reaberturas: number
          responsavel_id: number | null
          responsavel_violacao_primeira_resposta_id: number | null
          responsavel_violacao_resolucao_id: number | null
          setor_id: number
          situacao_sla: string
          sla_minutos_pausados: number
          sla_pausado_desde: string | null
          sla_primeira_resposta_violado: boolean
          sla_resolucao_violado: boolean
          solicitante_id: number
          status_id: number
          vence_primeira_resposta_em: string | null
          vence_resolucao_em: string | null
        }
        Insert: {
          aberto_em?: string
          aberto_por_id?: number | null
          assunto: string
          atualizado_em?: string
          avaliacao_comentario?: string | null
          avaliacao_nota?: number | null
          avaliado_em?: string | null
          base_tempo_sla: string
          busca?: unknown
          canal_id: number
          cancelado_em?: string | null
          categoria_id: number
          chamado_relacionado_id?: number | null
          cliente_id: number
          comportamento?: string
          concluido_em?: string | null
          descricao: string
          empresa_id: number
          id?: never
          motivo_bloqueio_reabertura?: string | null
          numero: string
          politica_sla_id: number
          prazo_primeira_resposta_min: number
          prazo_resolucao_min: number
          primeira_resposta_em?: string | null
          prioridade_id: number
          produto_id: number
          protocolo: number
          reabertura_bloqueada?: boolean
          reaberturas?: number
          responsavel_id?: number | null
          responsavel_violacao_primeira_resposta_id?: number | null
          responsavel_violacao_resolucao_id?: number | null
          setor_id: number
          situacao_sla?: string
          sla_minutos_pausados?: number
          sla_pausado_desde?: string | null
          sla_primeira_resposta_violado?: boolean
          sla_resolucao_violado?: boolean
          solicitante_id: number
          status_id: number
          vence_primeira_resposta_em?: string | null
          vence_resolucao_em?: string | null
        }
        Update: {
          aberto_em?: string
          aberto_por_id?: number | null
          assunto?: string
          atualizado_em?: string
          avaliacao_comentario?: string | null
          avaliacao_nota?: number | null
          avaliado_em?: string | null
          base_tempo_sla?: string
          busca?: unknown
          canal_id?: number
          cancelado_em?: string | null
          categoria_id?: number
          chamado_relacionado_id?: number | null
          cliente_id?: number
          comportamento?: string
          concluido_em?: string | null
          descricao?: string
          empresa_id?: number
          id?: never
          motivo_bloqueio_reabertura?: string | null
          numero?: string
          politica_sla_id?: number
          prazo_primeira_resposta_min?: number
          prazo_resolucao_min?: number
          primeira_resposta_em?: string | null
          prioridade_id?: number
          produto_id?: number
          protocolo?: number
          reabertura_bloqueada?: boolean
          reaberturas?: number
          responsavel_id?: number | null
          responsavel_violacao_primeira_resposta_id?: number | null
          responsavel_violacao_resolucao_id?: number | null
          setor_id?: number
          situacao_sla?: string
          sla_minutos_pausados?: number
          sla_pausado_desde?: string | null
          sla_primeira_resposta_violado?: boolean
          sla_resolucao_violado?: boolean
          solicitante_id?: number
          status_id?: number
          vence_primeira_resposta_em?: string | null
          vence_resolucao_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chamados_base_tempo_sla_fkey"
            columns: ["base_tempo_sla"]
            isOneToOne: false
            referencedRelation: "bases_tempo_sla"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "chamados_chamado_relacionado_id_fkey"
            columns: ["chamado_relacionado_id"]
            isOneToOne: false
            referencedRelation: "chamados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chamados_comportamento_fkey"
            columns: ["comportamento"]
            isOneToOne: false
            referencedRelation: "comportamentos_status"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "chamados_empresa_id_canal_id_fkey"
            columns: ["empresa_id", "canal_id"]
            isOneToOne: false
            referencedRelation: "canais_origem"
            referencedColumns: ["empresa_id", "id"]
          },
          {
            foreignKeyName: "chamados_empresa_id_categoria_id_fkey"
            columns: ["empresa_id", "categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["empresa_id", "id"]
          },
          {
            foreignKeyName: "chamados_empresa_id_politica_sla_id_fkey"
            columns: ["empresa_id", "politica_sla_id"]
            isOneToOne: false
            referencedRelation: "politicas_sla"
            referencedColumns: ["empresa_id", "id"]
          },
          {
            foreignKeyName: "chamados_empresa_id_prioridade_id_fkey"
            columns: ["empresa_id", "prioridade_id"]
            isOneToOne: false
            referencedRelation: "prioridades"
            referencedColumns: ["empresa_id", "id"]
          },
          {
            foreignKeyName: "chamados_empresa_id_status_id_fkey"
            columns: ["empresa_id", "status_id"]
            isOneToOne: false
            referencedRelation: "status"
            referencedColumns: ["empresa_id", "id"]
          },
          {
            foreignKeyName: "chamados_situacao_sla_fkey"
            columns: ["situacao_sla"]
            isOneToOne: false
            referencedRelation: "situacoes_sla"
            referencedColumns: ["codigo"]
          },
        ]
      }
      cliente_politica_sla: {
        Row: {
          cliente_id: number
          empresa_id: number
          politica_sla_id: number
        }
        Insert: {
          cliente_id: number
          empresa_id: number
          politica_sla_id: number
        }
        Update: {
          cliente_id?: number
          empresa_id?: number
          politica_sla_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "cliente_politica_sla_empresa_id_politica_sla_id_fkey"
            columns: ["empresa_id", "politica_sla_id"]
            isOneToOne: false
            referencedRelation: "politicas_sla"
            referencedColumns: ["empresa_id", "id"]
          },
        ]
      }
      comportamentos_status: {
        Row: {
          codigo: string
          descricao: string
          encerrado: boolean
          nome: string
          ordem: number
          pausa_sla: boolean
        }
        Insert: {
          codigo: string
          descricao: string
          encerrado: boolean
          nome: string
          ordem: number
          pausa_sla: boolean
        }
        Update: {
          codigo?: string
          descricao?: string
          encerrado?: boolean
          nome?: string
          ordem?: number
          pausa_sla?: boolean
        }
        Relationships: []
      }
      fila_emails: {
        Row: {
          chamado_id: number | null
          criado_em: string
          dados: Json
          destinatario: string
          empresa_id: number
          enviado_em: string | null
          enviar_apos: string
          id: number
          modelo: string
          status: string
          tentativas: number
          ultimo_erro: string | null
        }
        Insert: {
          chamado_id?: number | null
          criado_em?: string
          dados?: Json
          destinatario: string
          empresa_id: number
          enviado_em?: string | null
          enviar_apos?: string
          id?: never
          modelo: string
          status?: string
          tentativas?: number
          ultimo_erro?: string | null
        }
        Update: {
          chamado_id?: number | null
          criado_em?: string
          dados?: Json
          destinatario?: string
          empresa_id?: number
          enviado_em?: string | null
          enviar_apos?: string
          id?: never
          modelo?: string
          status?: string
          tentativas?: number
          ultimo_erro?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fila_emails_chamado_id_fkey"
            columns: ["chamado_id"]
            isOneToOne: false
            referencedRelation: "chamados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_emails_modelo_fkey"
            columns: ["modelo"]
            isOneToOne: false
            referencedRelation: "modelos_email"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "fila_emails_status_fkey"
            columns: ["status"]
            isOneToOne: false
            referencedRelation: "status_envio_email"
            referencedColumns: ["codigo"]
          },
        ]
      }
      mensagens: {
        Row: {
          autor_id: string | null
          autor_interno: boolean
          autor_nome: string
          chamado_id: number
          corpo: string
          criado_em: string
          empresa_id: number
          id: number
          interna: boolean
        }
        Insert: {
          autor_id?: string | null
          autor_interno: boolean
          autor_nome: string
          chamado_id: number
          corpo: string
          criado_em?: string
          empresa_id: number
          id?: never
          interna?: boolean
        }
        Update: {
          autor_id?: string | null
          autor_interno?: boolean
          autor_nome?: string
          chamado_id?: number
          corpo?: string
          criado_em?: string
          empresa_id?: number
          id?: never
          interna?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_empresa_id_chamado_id_fkey"
            columns: ["empresa_id", "chamado_id"]
            isOneToOne: false
            referencedRelation: "chamados"
            referencedColumns: ["empresa_id", "id"]
          },
        ]
      }
      modelos_email: {
        Row: {
          codigo: string
          descricao: string
          nome: string
        }
        Insert: {
          codigo: string
          descricao: string
          nome: string
        }
        Update: {
          codigo?: string
          descricao?: string
          nome?: string
        }
        Relationships: []
      }
      paineis_cards: {
        Row: {
          colunas: string[]
          criado_em: string
          empresa_id: number
          filtros: Json
          id: number
          nome: string
          ordem: number
          usuario_id: number
        }
        Insert: {
          colunas?: string[]
          criado_em?: string
          empresa_id: number
          filtros?: Json
          id?: never
          nome: string
          ordem?: number
          usuario_id: number
        }
        Update: {
          colunas?: string[]
          criado_em?: string
          empresa_id?: number
          filtros?: Json
          id?: never
          nome?: string
          ordem?: number
          usuario_id?: number
        }
        Relationships: []
      }
      parametros_empresa: {
        Row: {
          aviso_sla_unidade: string
          aviso_sla_valor: number
          dias_reabertura: number
          empresa_id: number
          prefixo_protocolo: string
          regra_distribuicao: string
        }
        Insert: {
          aviso_sla_unidade?: string
          aviso_sla_valor?: number
          dias_reabertura?: number
          empresa_id: number
          prefixo_protocolo?: string
          regra_distribuicao?: string
        }
        Update: {
          aviso_sla_unidade?: string
          aviso_sla_valor?: number
          dias_reabertura?: number
          empresa_id?: number
          prefixo_protocolo?: string
          regra_distribuicao?: string
        }
        Relationships: [
          {
            foreignKeyName: "parametros_empresa_aviso_sla_unidade_fkey"
            columns: ["aviso_sla_unidade"]
            isOneToOne: false
            referencedRelation: "unidades_tempo"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "parametros_empresa_regra_distribuicao_fkey"
            columns: ["regra_distribuicao"]
            isOneToOne: false
            referencedRelation: "regras_distribuicao"
            referencedColumns: ["codigo"]
          },
        ]
      }
      politicas_sla: {
        Row: {
          base_tempo: string
          criado_em: string
          empresa_id: number
          id: number
          nome: string
          padrao: boolean
        }
        Insert: {
          base_tempo?: string
          criado_em?: string
          empresa_id: number
          id?: never
          nome: string
          padrao?: boolean
        }
        Update: {
          base_tempo?: string
          criado_em?: string
          empresa_id?: number
          id?: never
          nome?: string
          padrao?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "politicas_sla_base_tempo_fkey"
            columns: ["base_tempo"]
            isOneToOne: false
            referencedRelation: "bases_tempo_sla"
            referencedColumns: ["codigo"]
          },
        ]
      }
      prazos_sla: {
        Row: {
          categoria_id: number
          empresa_id: number
          politica_id: number
          primeira_resposta_min: number
          resolucao_min: number
        }
        Insert: {
          categoria_id: number
          empresa_id: number
          politica_id: number
          primeira_resposta_min: number
          resolucao_min: number
        }
        Update: {
          categoria_id?: number
          empresa_id?: number
          politica_id?: number
          primeira_resposta_min?: number
          resolucao_min?: number
        }
        Relationships: [
          {
            foreignKeyName: "prazos_sla_empresa_id_categoria_id_fkey"
            columns: ["empresa_id", "categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["empresa_id", "id"]
          },
          {
            foreignKeyName: "prazos_sla_empresa_id_politica_id_fkey"
            columns: ["empresa_id", "politica_id"]
            isOneToOne: false
            referencedRelation: "politicas_sla"
            referencedColumns: ["empresa_id", "id"]
          },
        ]
      }
      prioridades: {
        Row: {
          ativo: boolean
          cor: string
          empresa_id: number
          id: number
          nome: string
          ordem: number
          padrao: boolean
        }
        Insert: {
          ativo?: boolean
          cor?: string
          empresa_id: number
          id?: never
          nome: string
          ordem?: number
          padrao?: boolean
        }
        Update: {
          ativo?: boolean
          cor?: string
          empresa_id?: number
          id?: never
          nome?: string
          ordem?: number
          padrao?: boolean
        }
        Relationships: []
      }
      regras_distribuicao: {
        Row: {
          codigo: string
          descricao: string
          nome: string
        }
        Insert: {
          codigo: string
          descricao: string
          nome: string
        }
        Update: {
          codigo?: string
          descricao?: string
          nome?: string
        }
        Relationships: []
      }
      setor_status_padrao: {
        Row: {
          empresa_id: number
          setor_id: number
          status_id: number
        }
        Insert: {
          empresa_id: number
          setor_id: number
          status_id: number
        }
        Update: {
          empresa_id?: number
          setor_id?: number
          status_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "setor_status_padrao_empresa_id_status_id_fkey"
            columns: ["empresa_id", "status_id"]
            isOneToOne: false
            referencedRelation: "status"
            referencedColumns: ["empresa_id", "id"]
          },
        ]
      }
      situacoes_sla: {
        Row: {
          codigo: string
          cor: string
          nome: string
          ordem: number
        }
        Insert: {
          codigo: string
          cor: string
          nome: string
          ordem: number
        }
        Update: {
          codigo?: string
          cor?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      status: {
        Row: {
          ativo: boolean
          comportamento: string
          cor: string
          empresa_id: number
          id: number
          nome: string
          ordem: number
          padrao: boolean
        }
        Insert: {
          ativo?: boolean
          comportamento: string
          cor?: string
          empresa_id: number
          id?: never
          nome: string
          ordem?: number
          padrao?: boolean
        }
        Update: {
          ativo?: boolean
          comportamento?: string
          cor?: string
          empresa_id?: number
          id?: never
          nome?: string
          ordem?: number
          padrao?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "status_comportamento_fkey"
            columns: ["comportamento"]
            isOneToOne: false
            referencedRelation: "comportamentos_status"
            referencedColumns: ["codigo"]
          },
        ]
      }
      status_envio_email: {
        Row: {
          codigo: string
          nome: string
        }
        Insert: {
          codigo: string
          nome: string
        }
        Update: {
          codigo?: string
          nome?: string
        }
        Relationships: []
      }
      tipos_evento: {
        Row: {
          codigo: string
          nome: string
        }
        Insert: {
          codigo: string
          nome: string
        }
        Update: {
          codigo?: string
          nome?: string
        }
        Relationships: []
      }
      unidades_tempo: {
        Row: {
          codigo: string
          minutos: number
          nome: string
        }
        Insert: {
          codigo: string
          minutos: number
          nome: string
        }
        Update: {
          codigo?: string
          minutos?: number
          nome?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      abrir_chamado: {
        Args: {
          p_anexos?: Json
          p_assunto: string
          p_canal?: number
          p_categoria: number
          p_descricao: string
          p_prioridade?: number
          p_produto: number
          p_relacionado?: number
          p_solicitante?: number
        }
        Returns: {
          aberto_em: string
          aberto_por_id: number | null
          assunto: string
          atualizado_em: string
          avaliacao_comentario: string | null
          avaliacao_nota: number | null
          avaliado_em: string | null
          base_tempo_sla: string
          busca: unknown
          canal_id: number
          cancelado_em: string | null
          categoria_id: number
          chamado_relacionado_id: number | null
          cliente_id: number
          comportamento: string
          concluido_em: string | null
          descricao: string
          empresa_id: number
          id: number
          motivo_bloqueio_reabertura: string | null
          numero: string
          politica_sla_id: number
          prazo_primeira_resposta_min: number
          prazo_resolucao_min: number
          primeira_resposta_em: string | null
          prioridade_id: number
          produto_id: number
          protocolo: number
          reabertura_bloqueada: boolean
          reaberturas: number
          responsavel_id: number | null
          responsavel_violacao_primeira_resposta_id: number | null
          responsavel_violacao_resolucao_id: number | null
          setor_id: number
          situacao_sla: string
          sla_minutos_pausados: number
          sla_pausado_desde: string | null
          sla_primeira_resposta_violado: boolean
          sla_resolucao_violado: boolean
          solicitante_id: number
          status_id: number
          vence_primeira_resposta_em: string | null
          vence_resolucao_em: string | null
        }
        SetofOptions: {
          from: "*"
          to: "chamados"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      acoes_chamado: {
        Args: { p_chamado: number }
        Returns: {
          pode_abrir_vinculado: boolean
          pode_avaliar: boolean
          pode_cancelar: boolean
          pode_reabrir: boolean
          pode_responder: boolean
          reabrir_ate: string
        }[]
      }
      adicionar_responsavel: {
        Args: { p_atendente: number; p_chamado: number }
        Returns: undefined
      }
      alterar_prioridade: {
        Args: { p_chamado: number; p_prioridade: number }
        Returns: undefined
      }
      alterar_status: {
        Args: { p_chamado: number; p_motivo?: string; p_status: number }
        Returns: undefined
      }
      avaliar_chamado: {
        Args: { p_chamado: number; p_comentario?: string; p_nota: number }
        Returns: undefined
      }
      bloquear_reabertura: {
        Args: { p_chamado: number; p_motivo: string }
        Returns: undefined
      }
      cancelar_chamado: {
        Args: { p_chamado: number; p_motivo?: string }
        Returns: undefined
      }
      converter_em_nota_interna: {
        Args: { p_mensagem: number }
        Returns: undefined
      }
      definir_disponibilidade: {
        Args: { p_disponivel: boolean }
        Returns: undefined
      }
      reabrir_chamado: {
        Args: { p_chamado: number; p_motivo: string }
        Returns: undefined
      }
      reatribuir_chamado: {
        Args: { p_atendente: number; p_chamado: number; p_motivo?: string }
        Returns: undefined
      }
      reclassificar_chamado: {
        Args: { p_categoria: number; p_chamado: number; p_motivo: string }
        Returns: undefined
      }
      relatorio_indicadores: {
        Args: {
          p_categoria?: number
          p_cliente?: number
          p_fim: string
          p_inicio: string
          p_produto?: number
          p_responsavel?: number
          p_setor?: number
        }
        Returns: {
          abertos: number
          cancelados: number
          concluidos: number
          csat_medio: number
          media_primeira_resposta_min: number
          media_resolucao_min: number
          pct_primeira_resposta_no_prazo: number
          pct_resolucao_no_prazo: number
          reaberturas: number
          reclassificacoes_prazo_maior: number
          taxa_avaliacao: number
        }[]
      }
      relatorio_por_atendente: {
        Args: { p_fim: string; p_inicio: string; p_setor?: number }
        Returns: {
          atendente: string
          atendente_id: number
          atendidos: number
          avaliacoes: number
          concluidos: number
          csat_medio: number
          reaberturas: number
          reclassificacoes_prazo_maior: number
          sla_primeira_resposta_violado: number
          sla_resolucao_violado: number
          transferencias: number
        }[]
      }
      remover_responsavel: {
        Args: { p_atendente: number; p_chamado: number }
        Returns: undefined
      }
      responder_chamado: {
        Args: {
          p_anexos?: Json
          p_chamado: number
          p_corpo: string
          p_interna?: boolean
        }
        Returns: number
      }
      servico_concluir_email: {
        Args: { p_erro?: string; p_id: number }
        Returns: undefined
      }
      servico_reservar_emails: {
        Args: { p_limite?: number }
        Returns: {
          chamado_id: number | null
          criado_em: string
          dados: Json
          destinatario: string
          empresa_id: number
          enviado_em: string | null
          enviar_apos: string
          id: number
          modelo: string
          status: string
          tentativas: number
          ultimo_erro: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "fila_emails"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      transferir_setor: {
        Args: { p_chamado: number; p_motivo?: string; p_setor: number }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  frotas: {
    Tables: {
      anexos: {
        Row: {
          caminho: string
          criado_em: string
          empresa_id: number
          enviado_por: string | null
          id: number
          nome_arquivo: string
          tamanho_bytes: number
          tipo_mime: string | null
          veiculo_id: number | null
          vistoria_id: number | null
        }
        Insert: {
          caminho: string
          criado_em?: string
          empresa_id: number
          enviado_por?: string | null
          id?: never
          nome_arquivo: string
          tamanho_bytes: number
          tipo_mime?: string | null
          veiculo_id?: number | null
          vistoria_id?: number | null
        }
        Update: {
          caminho?: string
          criado_em?: string
          empresa_id?: number
          enviado_por?: string | null
          id?: never
          nome_arquivo?: string
          tamanho_bytes?: number
          tipo_mime?: string | null
          veiculo_id?: number | null
          vistoria_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "anexos_empresa_id_veiculo_id_fkey"
            columns: ["empresa_id", "veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["empresa_id", "id"]
          },
          {
            foreignKeyName: "anexos_vistoria_id_fkey"
            columns: ["vistoria_id"]
            isOneToOne: false
            referencedRelation: "vistorias"
            referencedColumns: ["id"]
          },
        ]
      }
      itens_vistoria: {
        Row: {
          codigo: string
          nome: string
          ordem: number
        }
        Insert: {
          codigo: string
          nome: string
          ordem: number
        }
        Update: {
          codigo?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      situacoes_item: {
        Row: {
          codigo: string
          nome: string
          ordem: number
        }
        Insert: {
          codigo: string
          nome: string
          ordem?: number
        }
        Update: {
          codigo?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      tipos_vistoria: {
        Row: {
          codigo: string
          nome: string
          ordem: number
        }
        Insert: {
          codigo: string
          nome: string
          ordem?: number
        }
        Update: {
          codigo?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      veiculos: {
        Row: {
          ano: number | null
          ativo: boolean
          cor: string | null
          criado_em: string
          empresa_id: number
          id: number
          marca: string | null
          modelo: string
          placa: string
          proprio: boolean
          renavam: string | null
        }
        Insert: {
          ano?: number | null
          ativo?: boolean
          cor?: string | null
          criado_em?: string
          empresa_id: number
          id?: never
          marca?: string | null
          modelo: string
          placa: string
          proprio?: boolean
          renavam?: string | null
        }
        Update: {
          ano?: number | null
          ativo?: boolean
          cor?: string | null
          criado_em?: string
          empresa_id?: number
          id?: never
          marca?: string | null
          modelo?: string
          placa?: string
          proprio?: boolean
          renavam?: string | null
        }
        Relationships: []
      }
      vistoria_avaliacoes: {
        Row: {
          item_codigo: string
          observacao: string | null
          situacao: string
          vistoria_id: number
        }
        Insert: {
          item_codigo: string
          observacao?: string | null
          situacao: string
          vistoria_id: number
        }
        Update: {
          item_codigo?: string
          observacao?: string | null
          situacao?: string
          vistoria_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "vistoria_avaliacoes_item_codigo_fkey"
            columns: ["item_codigo"]
            isOneToOne: false
            referencedRelation: "itens_vistoria"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "vistoria_avaliacoes_situacao_fkey"
            columns: ["situacao"]
            isOneToOne: false
            referencedRelation: "situacoes_item"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "vistoria_avaliacoes_vistoria_id_fkey"
            columns: ["vistoria_id"]
            isOneToOne: false
            referencedRelation: "vistorias"
            referencedColumns: ["id"]
          },
        ]
      }
      vistorias: {
        Row: {
          analise_em: string | null
          apto_proxima: boolean | null
          chamado_id: number | null
          combustivel_adequado: boolean | null
          criado_em: string
          devolvido_em: string | null
          documento_regular: boolean | null
          empresa_id: number
          gestor_id: number | null
          id: number
          motorista_id: number | null
          municipio_visitado: string | null
          obs_entrega: string | null
          obs_retirada: string | null
          ocupacao: string | null
          odometro_final: number | null
          odometro_inicial: number | null
          retirada_em: string | null
          situacao_condizente: boolean | null
          tipo: string
          veiculo_id: number
        }
        Insert: {
          analise_em?: string | null
          apto_proxima?: boolean | null
          chamado_id?: number | null
          combustivel_adequado?: boolean | null
          criado_em?: string
          devolvido_em?: string | null
          documento_regular?: boolean | null
          empresa_id: number
          gestor_id?: number | null
          id?: never
          motorista_id?: number | null
          municipio_visitado?: string | null
          obs_entrega?: string | null
          obs_retirada?: string | null
          ocupacao?: string | null
          odometro_final?: number | null
          odometro_inicial?: number | null
          retirada_em?: string | null
          situacao_condizente?: boolean | null
          tipo?: string
          veiculo_id: number
        }
        Update: {
          analise_em?: string | null
          apto_proxima?: boolean | null
          chamado_id?: number | null
          combustivel_adequado?: boolean | null
          criado_em?: string
          devolvido_em?: string | null
          documento_regular?: boolean | null
          empresa_id?: number
          gestor_id?: number | null
          id?: never
          motorista_id?: number | null
          municipio_visitado?: string | null
          obs_entrega?: string | null
          obs_retirada?: string | null
          ocupacao?: string | null
          odometro_final?: number | null
          odometro_inicial?: number | null
          retirada_em?: string | null
          situacao_condizente?: boolean | null
          tipo?: string
          veiculo_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "vistorias_empresa_id_veiculo_id_fkey"
            columns: ["empresa_id", "veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["empresa_id", "id"]
          },
          {
            foreignKeyName: "vistorias_tipo_fkey"
            columns: ["tipo"]
            isOneToOne: false
            referencedRelation: "tipos_vistoria"
            referencedColumns: ["codigo"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  administracao: {
    Enums: {},
  },
  atendimento: {
    Enums: {},
  },
  frotas: {
    Enums: {},
  },
} as const
