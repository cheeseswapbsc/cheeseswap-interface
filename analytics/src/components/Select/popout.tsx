import React, { Component } from 'react'
import styled, { withTheme } from 'styled-components'
import type { DefaultTheme } from 'styled-components'

import Select from 'react-select'

interface SelectOption {
  label: string
  value: string
}

interface PopoutProps {
  data: SelectOption[]
  theme: DefaultTheme
}

interface PopoutState {
  isOpen: boolean
  value: SelectOption | null
}

const selectStyles = (theme: DefaultTheme) => ({
  control: styles => ({
    ...styles,
    padding: '1rem',
    border: 'none',
    backgroundColor: 'transparent',
    borderBottom: `1px solid ${theme.divider}`,
    boxShadow: 'none',
    borderRadius: 0,
    ':hover': {
      borderColor: theme.primary1
    }
  }),
  input: styles => ({
    ...styles,
    color: theme.text1
  }),
  placeholder: styles => ({
    ...styles,
    color: theme.text3
  }),
  valueContainer: styles => ({
    ...styles,
    padding: 0
  }),
  menu: () => null
})

class Popout extends Component<PopoutProps, PopoutState> {
  state: PopoutState = { isOpen: false, value: null }
  toggleOpen = () => {
    this.setState(state => ({ isOpen: !state.isOpen }))
  }

  onSelectChange = (value: SelectOption | null) => {
    this.toggleOpen()
    this.setState({ value })
  }

  render() {
    const { isOpen, value } = this.state
    return (
      <Dropdown
        isOpen={isOpen}
        onClose={this.toggleOpen}
        target={
          <Trigger
            onClick={this.toggleOpen}
          >
            {value ? value.label : 'Select...'}
          </Trigger>
        }
      >
        <Select
          autoFocus
          backspaceRemovesValue={false}
          components={{ DropdownIndicator, IndicatorSeparator: null }}
          controlShouldRenderValue={false}
          hideSelectedOptions={false}
          isClearable={false}
          menuIsOpen
          onChange={this.onSelectChange}
          options={this.props.data}
          placeholder="Search..."
          styles={selectStyles(this.props.theme)}
          tabSelectsValue={false}
          value={value}
        />
      </Dropdown>
    )
  }
}

// styled components
const Trigger = styled.button`
  padding: 8px 12px;
  border: 1px solid ${({ theme }) => theme.divider};
  border-radius: 8px;
  background: ${({ theme }) => theme.bg1};
  color: ${({ theme }) => theme.text1};
  font: inherit;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;

  &:hover {
    border-color: ${({ theme }) => theme.primary1};
  }
`

const Wrapper = styled.div`
  @media only screen and (min-width: 768px) {
    max-width: 560px;
    max-height: 768px;
    position: absolute;
    margin-left: auto;
    margin-right: auto;
    border-radius: 1rem;
    padding-bottom: 1rem;
    left: 0;
    right: 0;
    bottom: 0;
    top: 0;
    margin-top: 4rem;
  }

  background-color: ${({ theme }) => theme.bg1};
  position: relative;
  bottom: 21rem;
  width: 100%;
  height: 21rem;
  z-index: 2000;
  border-top-left-radius: 1rem;
  border-top-right-radius: 1rem;
  transition: 0.25s ease-in-out;
`

const Menu = props => <Wrapper {...props} />

const Blanket = styled.div`
  bottom: 0;
  left: 0;
  top: 0;
  right: 0;
  background-color: ${({ theme }) => theme.modalBG || 'rgba(0, 0, 0, 0.6)'};
  position: fixed;
  z-index: 1;
`

const Dropdown = ({ children, isOpen, target, onClose }) => (
  <>
    {target}
    {isOpen ? <Menu>{children}</Menu> : null}
    {isOpen ? <Blanket onClick={onClose} /> : null}
  </>
)

const DropdownIndicator = () => (
  <span role="img" aria-label="Search">
    🔎
  </span>
)

export default withTheme(Popout)
