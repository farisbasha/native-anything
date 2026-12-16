import SwiftUI

// Port of src/screens/TrashScreen.tsx.

struct NavBar: View {
    @Environment(\.theme) private var theme
    @Environment(Router.self) private var router
    let back: String, title: String
    var backSize: CGFloat = 15, backWeight: UIFont.Weight = .medium
    var trailing: AnyView = AnyView(Color.clear.frame(width: 44, height: 44))
    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                Button { router.back() } label: {
                    HStack(spacing: 0) {
                        Feather(name: "chevron-left", size: 22, color: theme.textPrimary)
                        Txt(text: back, size: backSize, weight: backWeight, color: theme.textPrimary).padding(.leading, 4)
                    }
                    .frame(minWidth: 44, minHeight: 44, alignment: .leading)
                    .rnPressable("\(featherChar("chevron-left")), \(back)")
                }.buttonStyle(.plain)
                Spacer(minLength: 0)
                Txt(text: title, size: 17, weight: .bold, color: theme.textPrimary)
                Spacer(minLength: 0)
                trailing
            }
            .padding(.horizontal, 16).frame(height: 56 - 1)
            Hairline(color: theme.surfaceBorder, width: 1)
        }
    }
}

struct TrashScreen: View {
    @Environment(\.theme) private var theme
    @Environment(Store.self) private var store

    var body: some View {
        VStack(spacing: 0) {
            NavBar(back: "Back", title: "Trash", trailing: AnyView(
                Txt(text: "Empty", size: 15, weight: .semibold, color: theme.danger)
                    .frame(minWidth: 44, minHeight: 44, alignment: .trailing).opacity(store.trash.isEmpty ? 0.4 : 1)
                    .rnPressable("Empty")))
            if store.trash.isEmpty {
                VStack(spacing: 0) {
                    Feather(name: "trash-2", size: 28, color: theme.textMuted)
                        .frame(width: 64, height: 64).background(theme.surfaceBorder, in: Circle()).padding(.bottom, 16)
                    Txt(text: "Trash is Empty", size: 18, weight: .bold, color: theme.textPrimary).padding(.bottom, 8)
                    Txt(text: "Notes you delete will appear here before permanent removal.", size: 14, color: theme.textMuted,
                        lineHeight: 20, align: .center, fill: true)
                }
                .padding(.horizontal, 32).frame(maxHeight: .infinity)
            } else {
                ScrollView {
                    VStack(spacing: 12) {
                        ForEach(store.trash) { n in
                            CardBox(radius: 12, padding: 16) {
                                VStack(alignment: .leading, spacing: 0) {
                                    HStack(spacing: 0) {
                                        Txt(text: n.title.isEmpty ? "Untitled Note" : n.title, size: 16, weight: .bold,
                                            color: theme.textPrimary, lines: 1, fill: true).padding(.trailing, 8)
                                        Txt(text: trashDate(n.updated_at), size: 12, color: theme.textMuted)
                                    }
                                    .padding(.bottom, 8)
                                    if !n.body.isEmpty {
                                        Txt(text: n.body, size: 14, color: theme.textSecondary, lineHeight: 20, lines: 2, fill: true)
                                            .padding(.bottom, 12)
                                    }
                                    Hairline(color: theme.surfaceBorder)
                                    HStack(spacing: 16) {
                                        Spacer(minLength: 0)
                                        HStack(spacing: 6) {
                                            Feather(name: "rotate-ccw", size: 14, color: theme.accent)
                                            Txt(text: "Restore", size: 13, weight: .semibold, color: theme.accent)
                                        }.padding(.horizontal, 8).frame(minHeight: 44)
                                        .rnPressable("\(featherChar("rotate-ccw")), Restore")
                                        HStack(spacing: 6) {
                                            Feather(name: "trash-2", size: 14, color: theme.danger)
                                            Txt(text: "Delete Permanently", size: 13, weight: .semibold, color: theme.danger)
                                        }.padding(.horizontal, 8).frame(minHeight: 44)
                                        .rnPressable("\(featherChar("trash-2")), Delete Permanently")
                                    }
                                    .padding(.top, 12)
                                }
                            }
                        }
                    }
                    .padding(16)
                }
                .scrollIndicators(.hidden)
            }
        }
    }

    private func trashDate(_ iso: String) -> String {
        guard let d = parseISO(iso) else { return "" }
        let f = DateFormatter(); f.locale = .current
        f.setLocalizedDateFormatFromTemplate("MMMdyyyy")
        return f.string(from: d)
    }
}
