<script lang="ts">
	import type { ArtistSearchResult, DiscographyResponse, ReleaseGroup } from '$lib/musicbrainz'

	type Mode = 'core' | 'full'
	type TypeFilter = 'all' | 'Album' | 'EP' | 'Single'

	let query = ''
	let artists: ArtistSearchResult[] = []
	let selectedArtist: ArtistSearchResult | undefined
	let discography: DiscographyResponse | undefined
	let mode: Mode = 'core'
	let typeFilter: TypeFilter = 'all'
	let searchLoading = false
	let discographyLoading = false
	let error = ''
	let searchInput: HTMLInputElement
	let searchAbort: AbortController | undefined

	$: visibleReleaseGroups = filterReleaseGroups(discography?.releaseGroups ?? [], mode, typeFilter)
	$: yearGroups = groupByYear(visibleReleaseGroups)
	$: selectedCount = visibleReleaseGroups.length
	$: allCount = discography?.releaseGroups.length ?? 0

	async function runSearch() {
		const value = query.trim()
		error = ''
		if (value.length < 2) {
			artists = []
			return
		}

		searchAbort?.abort()
		searchAbort = new AbortController()
		searchLoading = true

		try {
			const response = await fetch(`/api/artists?q=${encodeURIComponent(value)}`, {
				signal: searchAbort.signal
			})
			if (!response.ok) throw new Error(await response.text())
			const payload = (await response.json()) as { artists: ArtistSearchResult[] }
			artists = payload.artists
			if (!selectedArtist && payload.artists[0]) await selectArtist(payload.artists[0])
		} catch (err) {
			if (err instanceof DOMException && err.name === 'AbortError') return
			error = err instanceof Error ? err.message : 'Search failed'
		} finally {
			searchLoading = false
		}
	}

	async function selectArtist(artist: ArtistSearchResult) {
		selectedArtist = artist
		discography = undefined
		error = ''
		discographyLoading = true

		try {
			const response = await fetch(`/api/discography/${artist.id}`)
			if (!response.ok) throw new Error(await response.text())
			discography = (await response.json()) as DiscographyResponse
			selectedArtist = discography.artist
		} catch (err) {
			error = err instanceof Error ? err.message : 'Discography lookup failed'
		} finally {
			discographyLoading = false
		}
	}

	function filterReleaseGroups(groups: ReleaseGroup[], currentMode: Mode, currentType: TypeFilter) {
		return groups.filter((group) => {
			if (currentMode === 'core' && !group.isCore) return false
			if (currentType !== 'all' && group.primaryType !== currentType) return false
			return true
		})
	}

	function groupByYear(groups: ReleaseGroup[]) {
		const grouped = new Map<string, ReleaseGroup[]>()
		for (const group of groups) {
			const bucket = grouped.get(group.year) ?? []
			bucket.push(group)
			grouped.set(group.year, bucket)
		}

		return [...grouped.entries()].map(([year, releases]) => ({ year, releases }))
	}

	function formatArtistMeta(artist: ArtistSearchResult) {
		return [artist.type, artist.country, artist.lifeSpan?.begin, artist.disambiguation]
			.filter(Boolean)
			.join(' / ')
	}

	function handleKeydown(event: KeyboardEvent) {
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
			event.preventDefault()
			searchInput?.focus()
			searchInput?.select()
		}
	}
</script>

<svelte:head>
	<title>Discography</title>
	<meta
		name="description"
		content="A clean MusicBrainz-backed artist discography browser, grouped by release year."
	/>
</svelte:head>

<svelte:window on:keydown={handleKeydown} />

<div class="page-shell">
	<header class="app-header">
		<div class="header-left">
			<h1>Discography</h1>
			<span class="slash" aria-hidden="true"></span>
			<p>artist releases, sorted by year, without the collector sludge</p>
		</div>

		<form class="header-right" on:submit|preventDefault={runSearch}>
			<label class="search-container">
				<span class="sr-only">Search artists</span>
				<input
					bind:this={searchInput}
					bind:value={query}
					autocomplete="off"
					placeholder="Search artist"
				/>
				<span class="search-shortcut">⌘K</span>
			</label>
			<button class="source-link search-button" disabled={searchLoading}>
				{searchLoading ? 'Wait' : 'Search'}
			</button>
		</form>
	</header>

	<div class="artist-bar">
		<span class="filter-label">artists</span>
		{#each artists as artist (artist.id)}
			<button
				class="provider-chip"
				class:active={selectedArtist?.id === artist.id}
				on:click={() => selectArtist(artist)}
				title={formatArtistMeta(artist)}
			>
				{artist.name}
				{#if artist.disambiguation}
					<span> · {artist.disambiguation}</span>
				{/if}
			</button>
		{:else}
			<button class="provider-chip active" on:click={() => searchInput?.focus()}>
				search an artist
			</button>
		{/each}
	</div>

	<div class="filter-bar">
		<span class="filter-label">view</span>
		<button class="provider-chip" class:active={mode === 'core'} on:click={() => (mode = 'core')}>
			core releases
		</button>
		<button class="provider-chip" class:active={mode === 'full'} on:click={() => (mode = 'full')}>
			full list
		</button>
		<span class="filter-label type-label">type</span>
		{#each ['all', 'Album', 'EP', 'Single'] as type}
			<button
				class="provider-chip"
				class:active={typeFilter === type}
				on:click={() => (typeFilter = type as TypeFilter)}
			>
				{type === 'all' ? 'all types' : type}
			</button>
		{/each}
	</div>

	<div class="status-strip">
		<span>{selectedCount.toLocaleString()} / {allCount.toLocaleString()} releases</span>
		<span>{discography?.counts.albums ?? 0} albums</span>
		<span>{discography?.counts.eps ?? 0} eps</span>
		<span>{discography?.counts.singles ?? 0} singles</span>
		<span>source: MusicBrainz</span>
	</div>

	<main class="content-viewport" aria-live="polite">
		{#if error}
			<section class="empty-state error-state">
				<p>{error}</p>
				<span>MusicBrainz may be rate-limiting this IP. Wait a few seconds and try again.</span>
			</section>
		{:else if discographyLoading}
			<section class="empty-state">
				<div class="loading-mark"></div>
				<p>Loading discography</p>
				<span>Fetching release groups from MusicBrainz at their polite API rate.</span>
			</section>
		{:else if discography}
			<section class="artist-summary">
				<div>
					<p class="eyebrow">{formatArtistMeta(discography.artist) || 'artist'}</p>
					<h2>{discography.artist.name}</h2>
				</div>
				{#if discography.artist.tags.length}
					<div class="tag-list">
						{#each discography.artist.tags as tag}
							<span>{tag}</span>
						{/each}
					</div>
				{/if}
			</section>

			<section class="discography-table" aria-label="Discography grouped by year">
				<div class="release-grid header-row" role="row">
					<div class="header-cell">Year</div>
					<div class="header-cell">Release</div>
					<div class="header-cell">Type</div>
					<div class="header-cell">Date</div>
					<div class="header-cell">Flags</div>
				</div>

				{#each yearGroups as group (group.year)}
					{#each group.releases as release, index (release.id)}
						<a
							class="release-grid release-row"
							href={`https://musicbrainz.org/release-group/${release.id}`}
							target="_blank"
							rel="noreferrer"
							role="row"
						>
							<div class="cell mono strong year-cell" role="cell">
								{index === 0 ? group.year : ''}
							</div>
							<div class="cell strong" role="cell">{release.title}</div>
							<div class="cell mono" role="cell">{release.primaryType}</div>
							<div class="cell mono" role="cell">{release.firstReleaseDate || '—'}</div>
							<div class="cell flags" role="cell">
								{#if release.isCore}
									<span class="modality">core</span>
								{/if}
								{#each release.secondaryTypes as secondary}
									<span class="modality">{secondary}</span>
								{/each}
							</div>
						</a>
					{/each}
				{:else}
					<section class="empty-state inline-empty">
						<p>No releases after filters</p>
						<span>Switch to full list or all types.</span>
					</section>
				{/each}
			</section>
		{:else}
			<section class="empty-state">
				<p>Find an artist</p>
				<span>Search uses MusicBrainz, then shows albums, EPs, and singles grouped by first release year.</span>
			</section>
		{/if}
	</main>
</div>
