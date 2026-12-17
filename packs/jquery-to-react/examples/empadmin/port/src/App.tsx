// The EmpAdmin page in React. The static part (navigation, sidebar, heading row, modal) is the original's <body> markup turned into
// JSX with every text node kept (tools of the pack's port log, entry 1 of EmpAdmin): React renders the same DOM, and the build
// pre-renders it into index.html and hydrates it (dom.20). The parts the original's jQuery writes are state:
// - the list: `$('.mainData').prev().html(table)` from a Mustache template, pagination.js's markup, the heading row's inline style;
// - the Bootstrap 3 modal (modal.01): `modal fade in` + `display: block`, `modal-open` on <body>, a backdrop at the end of <body>;
// - the Bootstrap dropdown: `open` on the <li>, `aria-expanded` on the toggle;
// - `alert` and `confirm`, kept (dom.11).
import { type CSSProperties, useEffect, useRef, useState } from 'react';

import { type Emp, request } from './api';
import { Pagination } from './Pagination';

const PAGE_SIZE = 10;
const inlineHandler = (code: string) => (el: HTMLElement | null) => el?.setAttribute('onclick', code);
const byId = (a: Emp, b: Emp) => Number(a.id) - Number(b.id);
const NO_RECORDS_STYLE: CSSProperties = { position: 'relative', top: '-670px', marginLeft: '43%' };

export function EmpAdmin() {
  // the table the page shows (`.main`): rows and the inline style jQuery's toggle leaves; null until the list is first loaded
  const [table, setTable] = useState<{ rows: Emp[]; style?: CSSProperties } | null>(null);
  // what pagination.js was last given, and its page
  const [pager, setPager] = useState<{ data: Emp[]; page: number } | null>(null);
  const [listed, setListed] = useState(false);
  const [noRecords, setNoRecords] = useState<{ hidden: boolean } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTouched, setMenuTouched] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTouched, setModalTouched] = useState(false);
  const [modalTitle, setModalTitle] = useState('Add Employee Details:');
  const [modalButton, setModalButton] = useState('Add Employee');
  const modalRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const fields = {
    Id: useRef<HTMLInputElement>(null),
    firstName: useRef<HTMLInputElement>(null),
    lastName: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
    phone: useRef<HTMLInputElement>(null),
  };

  // Bootstrap 3's modal: `modal-open` on <body> while it is open (an empty class attribute after it closed), focus on the dialog
  useEffect(() => {
    if (!modalTouched) return;
    document.body.className = modalOpen ? 'modal-open' : '';
    if (modalOpen) modalRef.current?.focus();
  }, [modalOpen, modalTouched]);
  const setModal = (open: boolean) => {
    setModalTouched(true);
    setModalOpen(open);
  };
  const modalStyle: CSSProperties | undefined = modalTouched ? { display: modalOpen ? 'block' : 'none' } : undefined;

  const toggleMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setMenuTouched(true);
    setMenuOpen((o) => !o);
  };

  // pagination.js's callback: the page's rows become the table (a new table element, so no inline style)
  const show = (data: Emp[], page: number) => {
    setPager({ data, page });
    if (data.length) setTable({ rows: data.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) });
  };

  const empList = () => {
    // `$('.noRecordsFound h3').fadeOut(300)`
    setNoRecords((n) => (n ? { hidden: true } : n));
    request<Emp[]>('GET', '/employee').then((data) => {
      if (!Array.isArray(data)) return;
      show([...data].sort(byId), 1);
    });
    setListed(true);
  };

  // The original's page calls its functions from inline handlers (`onclick="empList()"`), and the pre-registered flow finds the
  // link by that attribute. React does not render string `on*` props, so the port keeps that contract itself: the function on
  // `window`, the attribute set on the element after mount (dom.21). Only the inline handler calls it, so a click runs it once.
  const latest = useRef({ empList });
  latest.current = { empList };
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    w.empList = () => latest.current.empList();
    return () => {
      delete w.empList;
    };
  }, []);

  const searchEmp = () => {
    const name = searchRef.current?.value ?? '';
    if (name === '') return;
    request<Emp[]>('GET', `/employee?first_name=${name}`).then((data) => {
      if (!Array.isArray(data)) return;
      const sorted = [...data].sort(byId);
      if (sorted.length === 0) {
        // `$('.table').toggle('toggle')` hides the table that is there; the message is written twice (its template's second
        // `<h3>` is an opening tag, so the parser adds an empty heading)
        window.setTimeout(() => setTable((t) => (t ? { ...t, style: t.style ? undefined : { display: 'none' } } : t)), 400);
        setNoRecords({ hidden: false });
      }
      show(sorted, 1);
    });
  };

  const addEmp = () => {
    const emp = {
      id: fields.Id.current?.value ?? '',
      first_name: fields.firstName.current?.value ?? '',
      last_name: fields.lastName.current?.value ?? '',
      email: fields.email.current?.value ?? '',
      phone: fields.phone.current?.value ?? '',
    };
    if (emp.id === '') {
      request('POST', '/employee', emp).then((res) => {
        if (res === undefined) {
          window.alert('Error occured while adding employee details. Please try Again');
          return;
        }
        window.alert('Employee details added successfully...');
        setModal(!modalOpen);
      });
    } else {
      request('PUT', `/employee/${emp.id}`, emp).then((res) => {
        if (res === undefined) {
          window.alert('Error occured while Updating employee details. Please try Again');
          return;
        }
        window.alert('Employee details updated successfully...');
        setModal(!modalOpen);
        empList();
      });
    }
  };

  const deleteEmp = (id: Emp['id']) =>
    request('DELETE', `/employee/${id}`, undefined, true).then((res) => {
      if (res === undefined) return;
      // the server has deleted it already; OK only removes the row from the page
      if (window.confirm(`Are you sure? Deleting Employee with ID: ${id}`))
        setTable((t) => (t ? { ...t, rows: t.rows.filter((e) => String(e.id) !== String(id)) } : t));
    });

  const edit = (id: Emp['id']) =>
    request<Emp[]>('GET', `/employee?id=${id}`).then((data) => {
      if (!Array.isArray(data)) return;
      setModal(!modalOpen);
      setModalTitle('Update Employee Details:');
      const e = data[0];
      if (fields.Id.current) fields.Id.current.value = String(e.id);
      if (fields.firstName.current) fields.firstName.current.value = String(e.first_name);
      if (fields.lastName.current) fields.lastName.current.value = String(e.last_name);
      if (fields.email.current) fields.email.current.value = String(e.email);
      if (fields.phone.current) fields.phone.current.value = String(e.phone);
      setModalButton('Update Employee');
    });

  const headingStyle: CSSProperties | undefined = listed ? { top: '-720px', marginLeft: '200px' } : undefined;
  const tableEl = table && (
    <table className="table table-hover table-striped" style={table.style}>
      <thead>
        <tr>
          <th>ID</th>
          <th>First Name</th>
          <th>Last Name</th>
          <th>email</th>
          <th>Phone</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {table.rows.map((e) => (
          <tr key={e.id} className={String(e.id)}>
            <th scope="row">{e.id}</th>
            <td>{e.first_name}</td>
            <td>{e.last_name}</td>
            <td>{e.email}</td>
            <td>{e.phone}</td>
            <td>
              <span className="glyphicon glyphicon-pencil" onClick={() => edit(e.id)} />
              <span className="glyphicon glyphicon-trash" onClick={() => deleteEmp(e.id)} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  const pagination = pager && <Pagination total={pager.data.length} page={pager.page} pageSize={PAGE_SIZE} go={(n) => show(pager.data, n)} />;
  const noRecordsEl = noRecords && (
    <>
      <h3 style={noRecords.hidden ? { ...NO_RECORDS_STYLE, display: 'none' } : NO_RECORDS_STYLE}>No Employee records found.</h3>
      <h3 style={noRecords.hidden ? { ...NO_RECORDS_STYLE, display: 'none' } : NO_RECORDS_STYLE} />
    </>
  );

  return (
    <>
      {"\n\t"}
      <div className="bodyContent">
        {"\n\t\t"}
        {"\n\t\t"}
        <nav className="navbar navbar-inverse navbar-fixed-top">
          {"\n\t      "}
          <div className="container">
            {"\n\t        "}
            <div className="navbar-header">
              {"\n\t          "}
              <button type="button" className="navbar-toggle collapsed" data-toggle="collapse" data-target="#navbar" aria-expanded="false" aria-controls="navbar">
                {"\n\t            "}
                <span className="sr-only">
                  {"Toggle navigation"}
                </span>
                {"\n\t            "}
                <span className="icon-bar">
                </span>
                {"\n\t            "}
                <span className="icon-bar">
                </span>
                {"\n\t            "}
                <span className="icon-bar">
                </span>
                {"\n\t          "}
              </button>
              {"\n\t          "}
              <a className="navbar-brand navbar-logo" href="#">
                <img src="img/icon-hcm.png" />
              </a>
              {"\n\t        "}
            </div>
            {"\n\t      "}
          </div>
          {"\n\t    "}
          {"\n\t    "}
        </nav>
        {"\n\n\t    "}
        {"\n\t    "}
        <nav className="navbar navbar-default sidebar" role="navigation">
          {"\n\t\t    "}
          <div className="container-fluid">
            {"\n\t\t\t    "}
            <div className="navbar-header">
              {"\n\t\t\t      "}
              <button type="button" className="navbar-toggle" data-toggle="collapse" data-target="#bs-sidebar-navbar-collapse-1">
                {"\n\t\t\t        "}
                <span className="sr-only">
                  {"Toggle navigation"}
                </span>
                {"\n\t\t\t        "}
                <span className="icon-bar">
                </span>
                {"\n\t\t\t        "}
                <span className="icon-bar">
                </span>
                {"\n\t\t\t        "}
                <span className="icon-bar">
                </span>
                {"\n\t\t\t      "}
              </button>
              {"      \n\t\t\t    "}
            </div>
            {"\n\t\t\t    "}
            <div className="collapse navbar-collapse" id="bs-sidebar-navbar-collapse-1">
              {"\n\t\t\t      "}
              <ul className="nav navbar-nav">
                {"\n\t\t\t        "}
                <li className="active">
                  <a href="#">
                    {"Dashboard"}
                    <span className="pull-right hidden-xs showopacity glyphicon glyphicon-home">
                    </span>
                  </a>
                </li>
                {"\n\t\t\t        "}
                <li className={menuOpen ? 'dropdown open' : 'dropdown'}>
                  {"\n\t\t\t          "}
                  <a href="#" className="dropdown-toggle" data-toggle="dropdown" aria-expanded={menuTouched ? menuOpen : undefined} onClick={toggleMenu}>
                    {"Admin Profile "}
                    <span className="caret">
                    </span>
                    <span className="pull-right hidden-xs showopacity glyphicon glyphicon-user">
                    </span>
                  </a>
                  {"\n\t\t\t          "}
                  <ul className="dropdown-menu forAnimate" role="menu">
                    {"\n\t\t\t            "}
                    <li>
                      <a href="#">
                        {"Update"}
                      </a>
                    </li>
                    {"\n\t\t\t            "}
                    <li className="divider">
                    </li>
                    {"\n\t\t\t            "}
                    <li>
                      <a href="#">
                        {"Reportar"}
                      </a>
                    </li>
                    {"\n\t\t\t            "}
                    <li className="divider">
                    </li>
                    {"\n\t\t\t            "}
                    <li>
                      <a href="#">
                        {"Settings"}
                      </a>
                    </li>
                    {"\n\t\t\t          "}
                  </ul>
                  {"\n\t\t\t        "}
                </li>
                {"          \n\t\t\t        "}
                <li>
                  <a ref={inlineHandler('empList()')}>
                    {"All Employees"}
                    <span className="pull-right hidden-xs showopacity glyphicon glyphicon-th-list">
                    </span>
                  </a>
                </li>
                {"        \n\t\t\t        "}
                <li>
                  <a href="#">
                    {"Tags"}
                    <span className="pull-right hidden-xs showopacity glyphicon glyphicon-tags">
                    </span>
                  </a>
                </li>
                {"\n\t\t\t      "}
              </ul>
              {"\n\t\t\t    "}
            </div>
            {"\n\t\t  \t"}
          </div>
          {"\n\t\t"}
          {"\n\t\t"}
        </nav>
        {"\n\n\t\t"}
        {"\n\t\t"}
        <div>
          {"\n\t\t\t"}
          <div className="main">{tableEl}</div>
          {"\n\t\t\t"}
          <div className="mainData">
          </div>
          {"\n\t\t\t"}
          <div className="pagination-nav">{pagination}</div>
          {"\n\t\t"}
          {"\n\t\t"}
        </div>
        {"\n\n\t\t"}
        {"\n\t\t"}
        <div className="heading-row" style={headingStyle}>
          {"\n\t\t\t"}
          <div className="employeeAdd">
            {"\n\t\t\t\t"}
            <div className="tabHead">
              {"\n\t\t\t\t\t"}
              <h2>
                {"All Employees "}
                <span className="addEmp" data-toggle="modal" data-target="#empModal" onClick={() => setModal(true)}>
                  <span className="hidden-xs showopacity glyphicon glyphicon-plus">
                  </span>
                </span>
              </h2>
              {"\n\t\t\t\t"}
            </div>
            {"\n\t\t\t\t"}
            <div className="searchForm">
              {"\n\t\t\t\t\t"}
              <form className="pull-right">
                {"\n\t\t\t\t\t\t"}
                <div className="form-group">
                  {"\n\t\t\t\t          "}
                  <div className="input-group">
                    {"\n\t\t\t\t            "}
                    <input type="text" className="form-control" id="emp_search" placeholder="Search employee..." ref={searchRef} />
                    {"\n\t\t\t\t            "}
                    <span className="input-group-addon">
                      <span className="glyphicon glyphicon-search search" onClick={searchEmp}>
                      </span>
                    </span>
                    {"\n\t\t\t\t          "}
                  </div>
                  {"\n\t\t\t\t        "}
                </div>
                {"\n\t\t\t\t\t"}
              </form>
              {"\n\t\t\t\t"}
            </div>
            {"\n\t\t\t"}
          </div>
          {"\n\t\t"}
          {"\n\t\t"}
        </div>
        {"\n\n\t\t"}
        {"\n\t\t"}
        <div className="noRecordsFound">{noRecordsEl}</div>
        {"\n\n\t\t"}
        {"\n\t\t"}
        <div className={modalOpen ? 'modal fade in' : 'modal fade'} id="empModal" tabIndex={-1} role="dialog" aria-labelledby="myModalLabel" aria-hidden="true" style={modalStyle} ref={modalRef}>
          {"\n\t\t  "}
          <div className="modal-dialog" role="document">
            {"\n\t\t    "}
            <div className="modal-content">
              {"\n\t\t      "}
              <div className="modal-header">
                {"\n\t\t        "}
                <button type="button" className="close" data-dismiss="modal" aria-label="Close" onClick={() => setModal(false)}>
                  {"\n\t\t          "}
                  <span aria-hidden="true">
                    {"\u00d7"}
                  </span>
                  {"\n\t\t        "}
                </button>
                {"\n\t\t        "}
                <h4 className="modal-title" id="myModalLabel">
                  {modalTitle}
                </h4>
                {"\n\t\t      "}
              </div>
              {"\n\t\t      "}
              <div className="modal-body">
                {"\n\t\t      \t"}
                <form className="container-fluid">
                  {"\n\t\t\t\t    "}
                  <div className="form-group row">
                    {"\n\t\t\t\t      "}
                    <label htmlFor="Id" className="col-sm-3 col-form-label">
                      {"ID:"}
                    </label>
                    {"\n\t\t\t\t      "}
                    <div className="col-sm-8">
                      {"\n\t\t\t\t        "}
                      <input type="number" className="form-control" id="Id" placeholder="Employee ID Auto-Generated" readOnly ref={fields.Id} />
                      {"\n\t\t\t\t      "}
                    </div>
                    {"\n\t\t\t\t    "}
                  </div>
                  {"\n\t\t\t\t    "}
                  <div className="form-group row">
                    {"\n\t\t\t\t      "}
                    <label htmlFor="firstName" className="col-sm-3 col-form-label">
                      {"First Name:"}
                    </label>
                    {"\n\t\t\t\t      "}
                    <div className="col-sm-8">
                      {"\n\t\t\t\t        "}
                      <input type="text" className="form-control" id="firstName" placeholder="First Name" required ref={fields.firstName} />
                      {"\n\t\t\t\t      "}
                    </div>
                    {"\n\t\t\t\t    "}
                  </div>
                  {"\n\t\t\t\t    "}
                  <div className="form-group row">
                    {"\n\t\t\t\t      "}
                    <label htmlFor="lastName" className="col-sm-3 col-form-label">
                      {"Last Name:"}
                    </label>
                    {"\n\t\t\t\t      "}
                    <div className="col-sm-8">
                      {"\n\t\t\t\t        "}
                      <input type="text" className="form-control" id="lastName" placeholder="Last Name" ref={fields.lastName} />
                      {"\n\t\t\t\t      "}
                    </div>
                    {"\n\t\t\t\t    "}
                  </div>
                  {"\n\t\t\t\t    "}
                  <div className="form-group row">
                    {"\n\t\t\t\t      "}
                    <label htmlFor="email" className="col-sm-3 col-form-label">
                      {"Email:"}
                    </label>
                    {"\n\t\t\t\t      "}
                    <div className="col-sm-8">
                      {"\n\t\t\t\t        "}
                      <input type="email" className="form-control" id="email" placeholder="Emp Email" ref={fields.email} />
                      {"\n\t\t\t\t      "}
                    </div>
                    {"\n\t\t\t\t    "}
                  </div>
                  {"\n\t\t\t\t    "}
                  <div className="form-group row">
                    {"\n\t\t\t\t      "}
                    <label htmlFor="phone" className="col-sm-3 col-form-label">
                      {"Phone No:"}
                    </label>
                    {"\n\t\t\t\t      "}
                    <div className="col-sm-8">
                      {"\n\t\t\t\t        "}
                      <input type="number" className="form-control" id="phone" placeholder="Phone Number" ref={fields.phone} />
                      {"\n\t\t\t\t      "}
                    </div>
                    {"\n\t\t\t\t    "}
                  </div>
                  {"\n\t\t\t\t "}
                </form>
                {"\n\t\t      "}
              </div>
              {"\n\t\t      "}
              <div className="modal-footer">
                {"\n\t\t        "}
                <button type="button" className="btn btn-secondary" data-dismiss="modal" onClick={() => setModal(false)}>
                  {"Close"}
                </button>
                {"\n\t\t        "}
                <button type="submit" className="btn btn-primary" id="updateEmp" onClick={addEmp}>
                  {modalButton}
                </button>
                {"\n\t\t      "}
              </div>
              {"\n\t\t    "}
            </div>
            {"\n\t\t  "}
          </div>
          {"\n\t\t"}
          {"\n\t\t"}
        </div>
        {"\n\t"}
        {"\n\t"}
      </div>
      {"\n\n\t"}
      {"\n\t"}
      <footer className="footer-distributed">
        {"\n\t\t"}
        <h1 style={{ color: "red", textAlign: "center" }}>
          {"Foorter Under Construction"}
        </h1>
        {"\n\t\t"}
        {"\n\t\t"}
        {"\n\t"}
      </footer>
      {"\n\t"}
      {"\n\t"}
      {"\n\t"}
      {"\n\t"}
      {"\n\t"}
      {"\n"}
      {modalOpen && <div className="modal-backdrop fade in" />}
    </>
  );
}
