import React from 'react'
import styled from 'styled-components'
import { NavLink } from 'react-router-dom'
import { Activity, ChevronLeft, ChevronRight, Disc, PieChart, Users } from 'react-feather'

const Wrapper = styled.nav`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 100%;
  min-width: 0;
  position: relative;
  z-index: 10000;
  width: 100%;
  padding: 20px 12px;
  background: ${({ theme }) => theme.bg1};
  border-right: 1px solid ${({ theme }) => theme.bg3};

  @media screen and (max-width: 1080px) {
    flex-direction: row;
    align-items: center;
    min-height: auto;
    padding: 8px 12px;
    border-right: 0;
    border-bottom: 1px solid ${({ theme }) => theme.bg3};
    overflow-x: auto;
    ${({ $collapsed }) => $collapsed && 'overflow: hidden;'}
  }
`

const NavHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex: 0 0 auto;
  min-height: 32px;
  margin-bottom: 8px;

  @media screen and (max-width: 1080px) {
    margin: 0;
    width: ${({ $collapsed }) => ($collapsed ? '100%' : 'auto')};
  }
`

const ToggleButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  color: ${({ theme }) => theme.primary1};
  background: ${({ theme }) => theme.bg2};
  cursor: pointer;
  transition: background 150ms ease, color 150ms ease;

  &:hover,
  &:focus-visible {
    color: ${({ theme }) => theme.primary1};
    background: ${({ theme }) => theme.primary6};
    outline: none;
  }
`

const SectionLink = styled(NavLink).attrs({ activeClassName: 'active' })`
  display: flex;
  align-items: center;
  gap: 10px;
  justify-content: ${({ $collapsed }) => ($collapsed ? 'center' : 'flex-start')};
  padding: 10px ${({ $collapsed }) => ($collapsed ? '8px' : '12px')};
  border-radius: 10px;
  color: ${({ theme }) => theme.text2};
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  transition: background 150ms ease, color 150ms ease;

  @media screen and (max-width: 1080px) {
    flex: 0 0 auto;
  }

  @media screen and (max-width: 1080px) {
    display: ${({ $collapsed }) => ($collapsed ? 'none' : 'flex')};
  }

  &:hover,
  &.active {
    color: ${({ theme }) => theme.primary1};
    background: ${({ theme }) => theme.primary6};
  }

  svg {
    flex-shrink: 0;
  }
`

const LinkLabel = styled.span`
  display: ${({ $collapsed }) => ($collapsed ? 'none' : 'inline')};
`

export default function SideNav({ collapsed, onToggle }) {
  return (
    <Wrapper aria-label="Analytics sections" $collapsed={collapsed}>
      <NavHeader>
        <ToggleButton
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand analytics sidebar' : 'Collapse analytics sidebar'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </ToggleButton>
      </NavHeader>
      <SectionLink exact to="/analytics/home" $collapsed={collapsed} title="Overview">
        <Activity size={17} />
        <LinkLabel $collapsed={collapsed}>Overview</LinkLabel>
      </SectionLink>
      <SectionLink exact to="/analytics/tokens" $collapsed={collapsed} title="Tokens">
        <Disc size={17} />
        <LinkLabel $collapsed={collapsed}>Tokens</LinkLabel>
      </SectionLink>
      <SectionLink exact to="/analytics/pairs" $collapsed={collapsed} title="Pairs">
        <PieChart size={17} />
        <LinkLabel $collapsed={collapsed}>Pairs</LinkLabel>
      </SectionLink>
      <SectionLink exact to="/analytics/accounts" $collapsed={collapsed} title="Accounts">
        <Users size={17} />
        <LinkLabel $collapsed={collapsed}>Accounts</LinkLabel>
      </SectionLink>
    </Wrapper>
  )
}
