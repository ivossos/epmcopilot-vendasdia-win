@echo off
REM ============================================================
REM  EPM Copilot - Atualizar dados do EPBCS
REM  Roda todos os scripts de coleta e grava no SQLite
REM ============================================================

setlocal
SET ROOT=%~dp0

echo.
echo  Atualizando dados do EPBCS...
echo  ==============================

echo  [1/5] Dados ano corrente (FY26)...
python "%ROOT%scripts\fetch_current_data.py"
if errorlevel 1 ( echo  [ERRO] fetch_current_data.py falhou & goto :error )

echo  [2/5] Acompanhamento diario (VendaDia)...
python "%ROOT%scripts\fetch_vendasdia_data.py"
if errorlevel 1 ( echo  [ERRO] fetch_vendasdia_data.py falhou & goto :error )

echo  [3/5] Analise de produtos...
python "%ROOT%scripts\fetch_produtos_data.py"
if errorlevel 1 ( echo  [ERRO] fetch_produtos_data.py falhou & goto :error )

echo  [4/5] Trade Marketing...
python "%ROOT%scripts\export_trade_mkt_json.py"
if errorlevel 1 ( echo  [ERRO] export_trade_mkt_json.py falhou & goto :error )

echo  [5/5] Previsao de fluxo de caixa...
python "%ROOT%scripts\generate_cash_flow_forecast.py"
if errorlevel 1 ( echo  [ERRO] generate_cash_flow_forecast.py falhou & goto :error )

echo.
echo  Dados atualizados com sucesso!
echo  Reinicie o dashboard para ver as alteracoes.
pause
exit /b 0

:error
echo.
echo  Atualizacao concluida com erros. Verifique as mensagens acima.
pause
exit /b 1
