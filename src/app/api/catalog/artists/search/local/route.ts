import { createLocalSearchGetHandler } from '@/features/catalog-search/api/local-search-route';
import { artistSearchResultsSchema } from '@/features/artists/schemas/artist-search.schema';

export const dynamic = 'force-dynamic';

export const GET = createLocalSearchGetHandler({
  path: '/api/v1/artists/search/local',
  resultsSchema: artistSearchResultsSchema,
  queryRequiredMessage: 'Informe o nome do artista que deseja pesquisar.',
  invalidResponseCode: 'INVALID_LOCAL_ARTIST_SEARCH_RESPONSE',
  invalidResponseMessage: 'O serviço retornou dados locais inválidos para artistas.',
  fallbackCode: 'LOCAL_ARTIST_SEARCH_FAILED',
  fallbackMessage: 'Não foi possível pesquisar os artistas locais.',
});
