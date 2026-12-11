import React, { useEffect, useState } from 'react'

import { Autocomplete, TextField, Typography } from '@mui/material'

import { getUsers } from 'services/aphp/serviceUsers'
import { User } from 'types'
import { Direction, Order, OrderBy } from 'types/searchCriterias'
import { useDebounce } from 'utils/debounce'

import useStyles from '../../styles'

const ORDER_BY_LASTNAME: OrderBy = { orderBy: Order.LASTNAME, orderDirection: Direction.ASC }
const MIN_SEARCH_LENGTH = 2
const SEARCH_DELAY_MS = 500

export const toProjectLeaderName = (user: User) =>
  `${user.username} - ${[user.lastname?.toUpperCase(), user.firstname].filter(Boolean).join(' ')}`

type ProjectLeaderFieldProps = {
  id: string
  value: string
  maxLength: number
  onChange: (projectLeader: string) => void
}

const ProjectLeaderField = ({ id, value, maxLength, onChange }: ProjectLeaderFieldProps) => {
  const { classes } = useStyles()
  const [suggestions, setSuggestions] = useState<User[]>([])
  const [loading, setLoading] = useState(false)
  // seule une saisie lance la recherche : pas un porteur pré-rempli ni une suggestion choisie
  const [searchInput, setSearchInput] = useState('')
  const search = useDebounce(SEARCH_DELAY_MS, searchInput.trim())

  useEffect(() => {
    if (search.length < MIN_SEARCH_LENGTH) {
      setSuggestions([])
      // une recherche annulée en cours ne remet pas loading à false
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    getUsers(ORDER_BY_LASTNAME, 1, search, false, true)
      .then(({ users }) => {
        if (!cancelled) setSuggestions(users)
      })
      .catch((error) => {
        console.error('Erreur lors de la recherche du porteur du projet', error)
        if (!cancelled) setSuggestions([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [search])

  return (
    <Autocomplete
      id={id}
      freeSolo
      fullWidth
      options={suggestions}
      loading={loading}
      loadingText="Recherche…"
      inputValue={value}
      onInputChange={(_, newValue, reason) => {
        onChange(newValue)
        if (reason === 'input') setSearchInput(newValue)
      }}
      // la recherche est faite par le back
      filterOptions={(options) => options}
      getOptionLabel={(option) => (typeof option === 'string' ? option : toProjectLeaderName(option))}
      renderOption={(props, option) => {
        const { key, ...optionProps } = props
        return (
          <li
            key={option.username ?? key}
            {...optionProps}
            className={`${optionProps.className} ${classes.projectLeaderOption}`}
          >
            <Typography>{toProjectLeaderName(option)}</Typography>
            {option.email && (
              <Typography variant="caption" color="text.secondary">
                {option.email}
              </Typography>
            )}
          </li>
        )
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          className={classes.whiteField}
          slotProps={{ htmlInput: { ...params.inputProps, maxLength } }}
        />
      )}
    />
  )
}

export default ProjectLeaderField
