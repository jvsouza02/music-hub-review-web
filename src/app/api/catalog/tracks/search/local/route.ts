import { createLocalSearchGetHandler } from '@/features/catalog-search/api/local-search-route';
import { trackSearchResultsSchema } from '@/features/tracks/schemas/track-search.schema';

export const dynamic = 'force-dynamic';

export const GET = createLocalSearchGetHandler({
  path: '/api/v1/tracks/search/local',
  resultsSchema: trackSearchResultsSchema,
  queryRequiredMessage: 'Informe o nome da faixa que deseja pesquisar.',
  invalidResponseCode: 'INVALID_LOCAL_TRACK_SEARCH_RESPONSE',
  invalidResponseMessage: 'O serviço retornou dados locais inválidos para faixas.',
  fallbackCode: 'LOCAL_TRACK_SEARCH_FAILED',
  fallbackMessage: 'Não foi possível pesquisar as faixas locais.',
});
