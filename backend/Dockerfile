# Stage 1: Restore & Publish (.NET SDK 11.0.100 theo global.json)
# Lưu ý: cần kiểm tag chính xác trên Microsoft Container Registry (mcr.microsoft.com/dotnet/sdk:11.0.100 hoặc 11.0) khi pull thực tế
FROM mcr.microsoft.com/dotnet/sdk:11.0.100 AS build
WORKDIR /src

COPY global.json ./
COPY backend/Domain/Volunteer.Domain.csproj backend/Domain/
COPY backend/Application/Volunteer.Application.csproj backend/Application/
COPY backend/Infrastructure/Volunteer.Infrastructure.csproj backend/Infrastructure/
COPY backend/WebAPI/Volunteer.WebAPI.csproj backend/WebAPI/

RUN dotnet restore backend/WebAPI/Volunteer.WebAPI.csproj

COPY backend/ backend/
RUN dotnet publish backend/WebAPI/Volunteer.WebAPI.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish \
    /p:UseAppHost=false

# Stage 2: Runtime tối giản, chạy quyền non-root
# Lưu ý: cần kiểm tag runtime tương ứng trên MCR (mcr.microsoft.com/dotnet/aspnet:11.0.0 hoặc 11.0)
FROM mcr.microsoft.com/dotnet/aspnet:11.0.0 AS runtime
WORKDIR /app

# Cài thư viện font hệ thống cho QuestPDF (libquestpdf_skia.so) trên Linux container
RUN apt-get update \
    && apt-get install -y --no-install-recommends libfontconfig1 libfreetype6 \
    && rm -rf /var/lib/apt/lists/*

ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_HTTP_PORTS=8080 \
    DOTNET_RUNNING_IN_CONTAINER=true

EXPOSE 8080

COPY --from=build /app/publish ./

USER $APP_UID

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
    CMD ["dotnet", "Volunteer.WebAPI.dll", "--healthcheck"]

ENTRYPOINT ["dotnet", "Volunteer.WebAPI.dll"]
