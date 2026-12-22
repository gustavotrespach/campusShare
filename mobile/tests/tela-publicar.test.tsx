// Oferecer carona com a identidade visual (T39): seções em cards, estados de carregamento e o
// formulário completo. Os services são falsos; o valor por passageiro continua fora desta tela.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import TelaPublicarCarona from '../app/(autenticado)/caronas/publicar';
import { publicarCarona } from '@/services/caronas';
import { AppError } from '@/services/erros';
import { sugerirPreco, type SugestaoPreco } from '@/services/sugestao-preco';
import { listarMeusVeiculos, type Veiculo } from '@/services/veiculos';

jest.mock('expo-router', () => require('./apoio/expo-router-falso'));
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));
jest.mock('@/services/veiculos', () => ({ listarMeusVeiculos: jest.fn() }));
jest.mock('@/services/caronas', () => ({ publicarCarona: jest.fn() }));
jest.mock('@/services/sugestao-preco', () => ({ sugerirPreco: jest.fn() }));
jest.mock('@/services/localizacao', () => ({ obterLocalizacaoAtual: jest.fn() }));

const ONIX = {
  id_veiculo: 'v1',
  modelo: 'Onix',
  placa: 'IYK4B21',
  cor: 'Prata',
  qtd_lugares: 5,
  motorizacao: '1.0',
  consumo_kml: 12.5,
} as Veiculo;

const SEM_ROTA: SugestaoPreco = {
  distanciaKm: null,
  custoEstimadoCentavos: null,
  motivo: 'ROTA_INDISPONIVEL',
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(sugerirPreco).mockResolvedValue(SEM_ROTA);
});

describe('Oferecer carona (tela 7)', () => {
  it('mostra as seções, os campos e o botão de publicar', async () => {
    jest.mocked(listarMeusVeiculos).mockResolvedValue([ONIX]);
    await render(<TelaPublicarCarona />);

    for (const secao of ['Carro', 'Trajeto', 'Quando', 'Vagas e valor']) {
      expect(await screen.findByRole('header', { name: secao })).toBeOnTheScreen();
    }
    expect(screen.getByRole('radio', { name: 'Onix · IYK4B21' })).toBeSelected();
    expect(screen.getByLabelText('Descrição da origem')).toBeOnTheScreen();
    expect(screen.getByLabelText('Descrição do destino')).toBeOnTheScreen();
    expect(screen.getByText('Partida')).toBeOnTheScreen();
    expect(screen.getByText('Vagas para passageiros')).toBeOnTheScreen();
    expect(screen.getByLabelText('Custo total da viagem (R$)')).toBeOnTheScreen();
    expect(screen.getByText('Tolerância de espera')).toBeOnTheScreen();
    expect(screen.getByLabelText('Carona somente para mulheres')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Publicar carona' })).toBeOnTheScreen();
    // Quem calcula o valor por passageiro é o backend (ADR-005): só a explicação aparece aqui
    expect(screen.queryByText(/por passageiro: R\$/)).toBeNull();
  });

  it('sem o custo, mostra o erro no campo e não publica', async () => {
    jest.mocked(listarMeusVeiculos).mockResolvedValue([ONIX]);
    await render(<TelaPublicarCarona />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Publicar carona' }));

    expect(screen.getByText('Informe o custo total da viagem.')).toBeOnTheScreen();
    expect(publicarCarona).not.toHaveBeenCalled();
  });

  it('sem veículo, pede o cadastro de um', async () => {
    jest.mocked(listarMeusVeiculos).mockResolvedValue([]);
    await render(<TelaPublicarCarona />);

    expect(await screen.findByText('Cadastre um veículo primeiro')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar veículo' }));
    expect(router.push).toHaveBeenCalledWith('/veiculos/novo');
  });

  it('com erro ao carregar os veículos, mostra a mensagem e tenta de novo', async () => {
    jest
      .mocked(listarMeusVeiculos)
      .mockRejectedValueOnce(new AppError(0, 'SEM_CONEXAO', 'Sem conexão com a internet.'))
      .mockResolvedValueOnce([ONIX]);
    await render(<TelaPublicarCarona />);

    expect(await screen.findByText('Sem conexão com a internet.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('button', { name: 'Publicar carona' })).toBeOnTheScreen();
  });
});

describe('Sugestão de preço e teto (T26)', () => {
  const COM_CUSTO: SugestaoPreco = {
    distanciaKm: 192.92,
    custoEstimadoCentavos: 8990,
    motivo: null,
  };
  const TEXTO_SEM_ROTA =
    'Não foi possível calcular a rota agora. Você pode publicar com o valor que achar justo.';

  // Os 500 ms de espera antes de consultar e a resposta (promessa) do service
  async function esperarSugestao() {
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    await act(async () => {});
  }

  async function abrir() {
    jest.mocked(listarMeusVeiculos).mockResolvedValue([ONIX]);
    await render(<TelaPublicarCarona />);
    await screen.findByRole('button', { name: 'Publicar carona' });
  }

  const campoValor = () => screen.getByLabelText('Custo total da viagem (R$)');

  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('com custo: mostra distância e custo, preenche o campo vazio e informa o máximo', async () => {
    jest.mocked(sugerirPreco).mockResolvedValue(COM_CUSTO);
    await abrir();

    expect(screen.getByText('Calculando a distância…')).toBeOnTheScreen();
    expect(sugerirPreco).not.toHaveBeenCalled();
    await esperarSugestao();

    expect(sugerirPreco).toHaveBeenCalledTimes(1);
    expect(sugerirPreco).toHaveBeenCalledWith({
      idVeiculo: 'v1',
      origem: expect.objectContaining({ latitude: expect.any(Number) }),
      destino: expect.objectContaining({ latitude: expect.any(Number) }),
    });
    expect(screen.getByText('Distância: 192,9 km · Custo estimado: R$ 89,90')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Distância 192,9 quilômetros, custo estimado 89 reais e 90 centavos'),
    ).toBeOnTheScreen();
    expect(campoValor()).toHaveDisplayValue('89,90');
    expect(
      screen.getByText(/^Máximo para esta viagem: R\$ 89,90\. O valor é dividido/),
    ).toBeOnTheScreen();
    // O campo já tem o valor sugerido: o botão "Usar" não precisa aparecer
    expect(screen.queryByRole('button', { name: /Usar R\$ 89,90/ })).toBeNull();
  });

  it('não sobrescreve o valor digitado; "Usar R$ X" preenche o campo', async () => {
    jest.mocked(sugerirPreco).mockResolvedValue(COM_CUSTO);
    await abrir();

    await fireEvent.changeText(campoValor(), '50');
    await esperarSugestao();

    expect(campoValor()).toHaveDisplayValue('50');
    await fireEvent.press(screen.getByRole('button', { name: /Usar R\$ 89,90/ }));
    expect(campoValor()).toHaveDisplayValue('89,90');
    expect(screen.queryByRole('button', { name: /Usar R\$ 89,90/ })).toBeNull();
  });

  it('SEM_CONSUMO: mostra a distância, o aviso e o caminho para o cadastro do veículo', async () => {
    jest.mocked(sugerirPreco).mockResolvedValue({
      distanciaKm: 30.46,
      custoEstimadoCentavos: null,
      motivo: 'SEM_CONSUMO',
    });
    await abrir();
    await esperarSugestao();

    expect(screen.getByText('Distância: 30,5 km')).toBeOnTheScreen();
    expect(
      screen.getByText('Cadastre o consumo do carro (km/l) para ver a sugestão e o valor máximo.'),
    ).toBeOnTheScreen();
    expect(campoValor()).toHaveDisplayValue('');
    await fireEvent.press(screen.getByRole('button', { name: /Cadastrar o consumo/ }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/veiculos/[id]', params: { id: 'v1' } });
  });

  it.each([
    ['ROTA_INDISPONIVEL', () => jest.mocked(sugerirPreco).mockResolvedValue(SEM_ROTA)],
    [
      'falha na chamada',
      () =>
        jest
          .mocked(sugerirPreco)
          .mockRejectedValue(new AppError(0, 'SEM_CONEXAO', 'Sem conexão com a internet.')),
    ],
  ])('%s: avisa e a publicação continua funcionando (RN12)', async (_nome, configurar) => {
    configurar();
    jest.mocked(publicarCarona).mockResolvedValue('c9');
    await abrir();
    await esperarSugestao();

    expect(screen.getByText(TEXTO_SEM_ROTA)).toBeOnTheScreen();
    expect(screen.queryByText(/Máximo para esta viagem/)).toBeNull();

    await fireEvent.changeText(campoValor(), '24');
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar carona' }));
    await act(async () => {});

    expect(publicarCarona).toHaveBeenCalledWith(
      expect.objectContaining({ custoTotalCentavos: 2400 }),
    );
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/caronas/[id]',
      params: { id: 'c9' },
    });
  });

  it('resposta antiga é descartada ao trocar o destino no meio da consulta', async () => {
    let responderPrimeira: (sugestao: SugestaoPreco) => void = () => {};
    jest
      .mocked(sugerirPreco)
      .mockImplementationOnce(
        () =>
          new Promise<SugestaoPreco>((resolver) => {
            responderPrimeira = resolver;
          }),
      )
      .mockResolvedValueOnce({ distanciaKm: 25.1, custoEstimadoCentavos: 5000, motivo: null });
    await abrir();

    // A primeira consulta sai e fica sem resposta
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(sugerirPreco).toHaveBeenCalledTimes(1);

    // O motorista troca o destino: depois da espera, sai a segunda consulta
    const [, destinoArroio] = screen.getAllByRole('radio', { name: 'Arroio do Sal' });
    await fireEvent.press(destinoArroio!);
    expect(screen.getByText('Calculando a distância…')).toBeOnTheScreen();
    await esperarSugestao();
    expect(sugerirPreco).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Distância: 25,1 km · Custo estimado: R$ 50,00')).toBeOnTheScreen();

    // A resposta da primeira chega atrasada e não muda nada
    await act(async () => {
      responderPrimeira({ distanciaKm: 192.92, custoEstimadoCentavos: 9999, motivo: null });
    });
    expect(screen.getByText('Distância: 25,1 km · Custo estimado: R$ 50,00')).toBeOnTheScreen();
    expect(screen.queryByText(/R\$ 99,99/)).toBeNull();
    expect(campoValor()).toHaveDisplayValue('50,00');
  });

  it('PRECO_ACIMA_DO_TETO aparece embaixo do campo de valor, não no aviso geral', async () => {
    jest.mocked(sugerirPreco).mockResolvedValue(COM_CUSTO);
    jest
      .mocked(publicarCarona)
      .mockRejectedValue(
        new AppError(422, 'PRECO_ACIMA_DO_TETO', 'O valor máximo para esta viagem é R$ 89,90.'),
      );
    await abrir();
    await esperarSugestao();

    await fireEvent.changeText(campoValor(), '120');
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar carona' }));
    await act(async () => {});

    // A frase do backend toma o lugar da ajuda do campo (CampoTexto mostra erro ou ajuda)
    expect(screen.getByText('O valor máximo para esta viagem é R$ 89,90.')).toBeOnTheScreen();
    expect(screen.queryByText(/^Máximo para esta viagem/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
