import { Direction, OrderBy } from 'types/searchCriterias'
import apiBack from '../apiBackend'
import { Back_API_Response, User } from 'types'

/**
 * @param excludeMe - Laisse l'utilisateur connecté hors des résultats, pour suggérer d'autres personnes
 */
export const getUsers = async (
  orderBy: OrderBy,
  page?: number,
  searchInput?: string,
  onlyWithAccesses = false,
  excludeMe = false
) => {
  const searchFilter = searchInput ? `&search=${encodeURIComponent(searchInput)}` : ''
  const withAccess = onlyWithAccesses ? '&with_access=true' : ''
  const withoutMe = excludeMe ? '&exclude_me=true' : ''
  const usersResp = await apiBack.get<Back_API_Response<User>>(
    `/users/?manual_only=true&page=${page}&ordering=${orderBy.orderDirection === Direction.DESC ? '-' : ''}${
      orderBy.orderBy
    }${searchFilter}${withAccess}${withoutMe}`
  )

  if (usersResp.status === 200) {
    return {
      users: usersResp.data.results ?? [],
      total: usersResp.data.count ?? 0
    }
  } else {
    return {
      users: [],
      total: 0
    }
  }
}
