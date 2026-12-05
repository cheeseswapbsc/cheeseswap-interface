import React, { useMemo } from 'react'
import styled, { useTheme } from 'styled-components'
import PropTypes from 'prop-types'
import { default as ReactSelect } from 'react-select'
import { isMobile } from 'react-device-detect'

import Popout from './popout'

import { createSelectStyles } from './styles'

const MenuLabel = styled.div`
  display: flex;
  align-items: center;
  width: 100%;
  justify-content: flex-start;
  flex-direction: row;
`

const LabelBox = styled.div``

const LogoBox = styled.div`
  width: 30px;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  margin-right: 8px;
`

const CustomMenu = styled.div`
  background-color: ${({ theme }) => theme.bg1};
  border: 1px solid ${({ theme }) => theme.bg3};
  position: absolute;
  border-radius: 16px;
  box-shadow: 0 8px 24px ${({ theme }) => theme.shadow1};
  overflow: hidden;
  padding: 0;
  width: 180px;
  z-index: 5;
  margin-top: 10px;
  padding-top: 36px;
`

const FixedToggle = styled.div`
  position: absolute;
  height: 24px;
  z-index: 10;
  background-color: ${({ theme }) => theme.bg1};
  width: 100%;
  top: 8px;
  display: flex;
  align-items: center;
  padding-left: 12px;
  & > input {
    margin-right: 8px;
  }
`

let addressStart = new RegExp('^0x')
function customFilter(option, searchText) {
  const isAddress = addressStart.test(searchText)
  if (isAddress) {
    return option.data.tokenAddress
      .toString()
      .toLowerCase()
      .includes(searchText.toString().toLowerCase())
  }
  return option.data.label
    .toString()
    .toLowerCase()
    .includes(searchText.toString().toLowerCase())
}

const Select = ({ options, onChange, setCapEth, capEth, tokenSelect = false, placeholder, ...rest }) => {
  const theme = useTheme()
  const selectStyles = useMemo(() => createSelectStyles(theme, { mobile: isMobile }), [theme])
  const timeStyles = useMemo(() => createSelectStyles(theme, { time: true }), [theme])

  return tokenSelect ? (
    <ReactSelect
      placeholder={placeholder}
      isSearchable={true}
      onChange={onChange}
      options={options}
      value={placeholder}
      filterOption={customFilter}
      getOptionLabel={option => (
        <MenuLabel>
          <LogoBox>{option.logo}</LogoBox>
          <LabelBox>{option.label}</LabelBox>
        </MenuLabel>
      )}
      styles={selectStyles}
      {...rest}
      components={{
        DropdownIndicator: () => (
          <span role="img" aria-label={'viewer'} style={{ marginRight: '8px' }}>
            🔎
          </span>
        ),
        Menu: ({ children, innerRef, innerProps }) => {
          return (
            <CustomMenu ref={innerRef} {...innerProps}>
              <FixedToggle>
                <input
                  name="isGoing"
                  type="checkbox"
                  checked={capEth}
                  onChange={() => {
                    setCapEth(!capEth)
                  }}
                />
                Hide Low Liquidity
              </FixedToggle>
              {children}
            </CustomMenu>
          )
        }
      }}
    />
  ) : (
    <ReactSelect
      placeholder={placeholder}
      isSearchable={true}
      onChange={onChange}
      options={options}
      styles={timeStyles}
      {...rest}
    />
  )
}

Select.propTypes = {
  options: PropTypes.array.isRequired,
  onChange: PropTypes.func
}

export default Select

export { Popout }
