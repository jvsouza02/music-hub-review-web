import { createLocalSearchGetHandler } from '@/features/catalog-search/api/local-search-route';
import { albumSearchResultsSchema } from '@/features/albums/schemas/album-search.schema';

export const dynamic = 'force-dynamic';

export const GET = createLocalSearchGetHandler({
  path: '/api/v1/albums/search/local',
  resultsSchema: albumSearchResultsSchema,
  queryRequiredMessage: 'Informe o nome do álbum que deseja pesquisar.',
  invalidResponseCode: 'INVALID_LOCAL_ALBUM_SEARCH_RESPONSE',
  invalidResponseMessage: 'O serviço retornou dados locais inválidos para álbuns.',
  fallbackCode: 'LOCAL_ALBUM_SEARCH_FAILED',
  fallbackMessage: 'Não foi possível pesquisar os álbuns locais.',
});
